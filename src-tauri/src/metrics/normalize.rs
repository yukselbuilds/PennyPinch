use super::attribution::{self, Attribution};
use super::request_metadata::{
    duration, CompressionStatus, ErrorPresence, RequestMetadata, TransformCount,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use time::{format_description::well_known::Rfc3339, OffsetDateTime, UtcOffset};
use uuid::Uuid;

pub const MAX_TOKEN_COUNT: u64 = 9_007_199_254_740_991;
pub const MAX_OBSERVATIONS: usize = 10_000;
pub const MAX_SNAPSHOT_BYTES: usize = 2 * 1024 * 1024;
const WS_INPUT_BASIS_PREFIX: &str = "headroom-0.46.0-ws-json-v1:";

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Source {
    Proxy,
    Mcp,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CounterKind {
    LocalEstimate,
    ProviderTokenizer,
    Unknown,
}

#[derive(Clone, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub struct Basis {
    pub kind: CounterKind,
    pub tokenizer: Option<String>,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Component {
    MessageInput,
    WholeInput,
    ToolSchema,
    NovelInput,
    CacheInput,
    Output,
    Unknown,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Reading {
    pub tokens: Option<u64>,
    pub basis: Basis,
    pub component: Component,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Optimizer {
    Headroom,
    Rtk,
    Cache,
    Output,
}

#[derive(Clone, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
pub struct ProviderUsage {
    pub input: Option<u64>,
    pub output: Option<u64>,
    pub cached_input: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cache_write_input: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upstream_attempts: Option<u64>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub conflicted: bool,
}

impl ProviderUsage {
    fn conflict() -> Self {
        Self {
            conflicted: true,
            ..Self::default()
        }
    }

    fn merge(&mut self, incoming: &Self) {
        let mut conflict = self.conflicted || incoming.conflicted;
        for (current, next) in [
            (&mut self.input, incoming.input),
            (&mut self.output, incoming.output),
            (&mut self.cached_input, incoming.cached_input),
            (&mut self.cache_write_input, incoming.cache_write_input),
            (&mut self.upstream_attempts, incoming.upstream_attempts),
        ] {
            conflict |= current.zip(next).is_some_and(|(a, b)| a != b);
            *current = current.or(next);
        }
        if conflict {
            *self = Self::conflict();
        }
    }

    fn validate(&self) -> Result<(), NormalizeError> {
        for counter in [
            self.input,
            self.output,
            self.cached_input,
            self.cache_write_input,
            self.upstream_attempts,
        ] {
            if self.conflicted && counter.is_some() {
                return Err(NormalizeError::InvalidCounter);
            }
            validate_count(counter)?;
        }
        Ok(())
    }
}

// Origins and bases come from a trusted collector, never from arbitrary engine tags.
#[derive(Clone, Debug, Deserialize)]
pub struct Observation {
    #[serde(default)]
    pub metadata: RequestMetadata,
    #[serde(default)]
    pub attribution: Attribution,
    pub runtime_generation: String,
    pub request_id: String,
    pub source: Source,
    pub proxy_request_id: Option<String>,
    pub timestamp_utc: Option<String>,
    pub optimizer: Optimizer,
    pub before: Reading,
    pub after: Reading,
    pub provider_usage: ProviderUsage,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum MeasurementStatus {
    Measured,
    MissingCounter,
    UnknownBasis,
    Incomparable,
    Uncorrelated,
    MissingTimestamp,
    Conflict,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct NormalizedEvent {
    #[serde(default, skip_serializing_if = "RequestMetadata::is_unknown")]
    pub metadata: RequestMetadata,
    #[serde(default, skip_serializing_if = "Attribution::is_unknown")]
    pub attribution: Attribution,
    pub schema_version: u8,
    pub runtime_generation: String,
    pub origin_id: String,
    pub event_id: String,
    pub observed_via: Vec<Source>,
    pub timestamp_utc: Option<String>,
    pub optimizer: Optimizer,
    pub before: Reading,
    pub after: Reading,
    pub provider_usage: ProviderUsage,
    pub status: MeasurementStatus,
    pub saved_tokens: Option<i64>,
    pub saved_percent: Option<f64>,
    pub main_metric_eligible: bool,
}

#[derive(Debug, Serialize)]
pub struct NormalizedBatch {
    pub schema_version: u8,
    pub events: Vec<NormalizedEvent>,
    pub observations: usize,
    pub duplicate_observations: usize,
    pub conflicting_events: usize,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum NormalizeError {
    TooLarge,
    InvalidPayload,
    InvalidIdentity,
    InvalidTimestamp,
    InvalidCounter,
    InvalidBasis,
    UnsupportedEngineVersion,
}

#[derive(Debug, Serialize)]
pub struct EngineProjection {
    pub batch: NormalizedBatch,
    pub reported_request_count: Option<u64>,
    pub unidentified_rows: usize,
    pub rolling_window: bool,
    pub complete_traffic: bool,
    pub aggregate_only: bool,
}

fn valid_label(value: &str) -> bool {
    !value.is_empty() && value.len() <= 128 && value.bytes().all(|b| b.is_ascii_graphic())
}

fn generation(value: &str) -> Result<String, NormalizeError> {
    let parsed = Uuid::parse_str(value).map_err(|_| NormalizeError::InvalidIdentity)?;
    if parsed.is_nil() {
        return Err(NormalizeError::InvalidIdentity);
    }
    Ok(parsed.to_string())
}

fn validate_count(value: Option<u64>) -> Result<(), NormalizeError> {
    if value.is_some_and(|n| n > MAX_TOKEN_COUNT) {
        return Err(NormalizeError::InvalidCounter);
    }
    Ok(())
}

fn validate_reading(value: &Reading) -> Result<(), NormalizeError> {
    validate_count(value.tokens)?;
    if value
        .basis
        .tokenizer
        .as_deref()
        .is_some_and(|id| !valid_label(id))
        || (value.basis.kind == CounterKind::Unknown && value.basis.tokenizer.is_some())
    {
        return Err(NormalizeError::InvalidBasis);
    }
    Ok(())
}

pub(crate) fn opaque_id(parts: &[&str]) -> String {
    let mut hash = Sha256::new();
    for part in parts {
        hash.update((part.len() as u64).to_be_bytes());
        hash.update(part.as_bytes());
    }
    hex::encode(hash.finalize())
}

fn input_component(component: Component) -> bool {
    matches!(component, Component::MessageInput | Component::WholeInput)
}

fn slot(optimizer: Optimizer, component: Component) -> String {
    // Overlapping message/whole-input observations must conflict, never add twice.
    let optimizer = match optimizer {
        Optimizer::Headroom => "headroom",
        Optimizer::Rtk => "rtk",
        Optimizer::Cache => "cache",
        Optimizer::Output => "output",
    };
    let component = match component {
        Component::MessageInput | Component::WholeInput | Component::Unknown => "input",
        Component::ToolSchema => "tool_schema",
        Component::NovelInput => "novel_input",
        Component::CacheInput => "cache_input",
        Component::Output => "output",
    };
    format!("{optimizer}:{component}")
}

fn normalize_one(value: &Observation) -> Result<NormalizedEvent, NormalizeError> {
    let runtime_generation = generation(&value.runtime_generation)?;
    if !valid_label(&value.request_id)
        || value
            .proxy_request_id
            .as_deref()
            .is_some_and(|id| !valid_label(id))
        || (value.source == Source::Proxy
            && value
                .proxy_request_id
                .as_ref()
                .is_some_and(|id| id != &value.request_id))
    {
        return Err(NormalizeError::InvalidIdentity);
    }
    validate_reading(&value.before)?;
    validate_reading(&value.after)?;
    value.provider_usage.validate()?;
    let timestamp_utc = value
        .timestamp_utc
        .as_deref()
        .map(|stamp| {
            let parsed = OffsetDateTime::parse(stamp, &Rfc3339)
                .map_err(|_| NormalizeError::InvalidTimestamp)?;
            parsed
                .to_offset(UtcOffset::UTC)
                .format(&Rfc3339)
                .map_err(|_| NormalizeError::InvalidTimestamp)
        })
        .transpose()?;
    let proxy_origin = value.source == Source::Proxy || value.proxy_request_id.is_some();
    let origin_namespace = if proxy_origin {
        "proxy"
    } else {
        "mcp-unlinked"
    };
    let origin_request = value
        .proxy_request_id
        .as_deref()
        .unwrap_or(&value.request_id);
    let origin_id = opaque_id(&[&runtime_generation, origin_namespace, origin_request]);
    attribution::validate(&value.attribution, &origin_id)?;
    value.metadata.validate()?;
    let status = if value.before.tokens.is_none() || value.after.tokens.is_none() {
        MeasurementStatus::MissingCounter
    } else if value.before.basis.kind == CounterKind::Unknown
        || value.after.basis.kind == CounterKind::Unknown
        || value.before.basis.tokenizer.is_none()
        || value.after.basis.tokenizer.is_none()
    {
        MeasurementStatus::UnknownBasis
    } else if value.before.basis != value.after.basis
        || value.before.component == Component::Unknown
        || value.before.component != value.after.component
    {
        MeasurementStatus::Incomparable
    } else if !proxy_origin {
        MeasurementStatus::Uncorrelated
    } else if timestamp_utc.is_none() {
        MeasurementStatus::MissingTimestamp
    } else {
        MeasurementStatus::Measured
    };
    let (saved_tokens, saved_percent) = if status == MeasurementStatus::Measured {
        let before = value.before.tokens.unwrap();
        let after = value.after.tokens.unwrap();
        let saved = before as i64 - after as i64;
        (
            Some(saved),
            (before > 0).then(|| 100.0 * saved as f64 / before as f64),
        )
    } else {
        (None, None)
    };
    Ok(NormalizedEvent {
        metadata: value.metadata.clone(),
        attribution: value.attribution.clone(),
        schema_version: 1,
        runtime_generation,
        event_id: opaque_id(&[&origin_id, &slot(value.optimizer, value.before.component)]),
        origin_id,
        observed_via: vec![value.source],
        timestamp_utc,
        optimizer: value.optimizer,
        before: value.before.clone(),
        after: value.after.clone(),
        provider_usage: value.provider_usage.clone(),
        status,
        saved_tokens,
        saved_percent,
        main_metric_eligible: status == MeasurementStatus::Measured
            && value.optimizer == Optimizer::Headroom
            && input_component(value.before.component),
    })
}

pub fn normalize(observations: &[Observation]) -> Result<NormalizedBatch, NormalizeError> {
    if observations.len() > MAX_OBSERVATIONS {
        return Err(NormalizeError::TooLarge);
    }
    let mut events: BTreeMap<String, NormalizedEvent> = BTreeMap::new();
    let mut duplicate_observations = 0;
    let mut conflicting_events = 0;
    for value in observations {
        let incoming = normalize_one(value)?;
        if let Some(current) = events.get_mut(&incoming.event_id) {
            duplicate_observations += 1;
            if merge_event(current, &incoming) {
                conflicting_events += 1;
            }
        } else {
            events.insert(incoming.event_id.clone(), incoming);
        }
    }
    Ok(NormalizedBatch {
        schema_version: 1,
        events: events.into_values().collect(),
        observations: observations.len(),
        duplicate_observations,
        conflicting_events,
    })
}

pub(crate) fn merge_event(current: &mut NormalizedEvent, incoming: &NormalizedEvent) -> bool {
    let mut comparison = incoming.clone();
    preserve_owned_ws_input(current, incoming);
    preserve_owned_ws_input(&mut comparison, current);
    comparison.observed_via = current.observed_via.clone();
    comparison.attribution = current.attribution.clone();
    comparison.metadata = current.metadata.clone();
    comparison.provider_usage = current.provider_usage.clone();
    let new_conflict = current.status != MeasurementStatus::Conflict && *current != comparison;
    attribution::merge(&mut current.attribution, &incoming.attribution);
    current.metadata.merge(&incoming.metadata);
    if new_conflict {
        current.status = MeasurementStatus::Conflict;
        current.before = unverified_reading(None);
        current.after = unverified_reading(None);
        current.provider_usage = ProviderUsage::default();
        current.saved_tokens = None;
        current.saved_percent = None;
        current.main_metric_eligible = false;
    }
    if current.status != MeasurementStatus::Conflict {
        current.provider_usage.merge(&incoming.provider_usage);
    }
    if current.status == MeasurementStatus::Conflict
        && current.timestamp_utc != incoming.timestamp_utc
    {
        current.timestamp_utc = None;
    }
    for source in &incoming.observed_via {
        if !current.observed_via.contains(source) {
            current.observed_via.push(*source);
        }
    }
    current.observed_via.sort_by_key(|s| match s {
        Source::Proxy => 0,
        Source::Mcp => 1,
    });
    new_conflict
}

fn preserve_owned_ws_input(target: &mut NormalizedEvent, source: &NormalizedEvent) {
    // The stats and private usage snapshots are read separately. A legacy row
    // for this event can arrive before attribution or after the sidecar expires.
    if target.observed_via == [Source::Proxy]
        && !target.provider_usage.conflicted
        && matches!(
            target.status,
            MeasurementStatus::UnknownBasis | MeasurementStatus::MissingCounter
        )
        && target.before == unverified_reading(target.before.tokens)
        && target.after == unverified_reading(target.after.tokens)
        && source.main_metric_eligible
        && source.observed_via.contains(&Source::Proxy)
        && source.before.component == Component::WholeInput
        && source.before.basis.kind == CounterKind::LocalEstimate
        && source.before.basis.tokenizer.as_deref().is_some_and(|id| {
            id.starts_with(WS_INPUT_BASIS_PREFIX)
                || id.starts_with("headroom-0.45.0-ws-json-v1:")
                || id.starts_with("headroom-0.44.0-ws-json-v1:")
        })
    {
        target.before = source.before.clone();
        target.after = source.after.clone();
        target.status = source.status;
        target.saved_tokens = source.saved_tokens;
        target.saved_percent = source.saved_percent;
        target.main_metric_eligible = true;
    }
}

/// Revalidate the bounded schema at the persistent-store trust boundary.
pub(crate) fn validate_event(value: &NormalizedEvent) -> Result<(), NormalizeError> {
    value.metadata.validate()?;
    attribution::validate(&value.attribution, &value.origin_id)?;
    let valid_hash = |s: &str| {
        s.len() == 64
            && s.bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    };
    if value.schema_version != 1
        || generation(&value.runtime_generation)? != value.runtime_generation
        || !valid_hash(&value.origin_id)
        || !valid_hash(&value.event_id)
        || value.observed_via.is_empty()
        || value.observed_via.len() > 2
        || (value.observed_via.len() == 2 && value.observed_via != [Source::Proxy, Source::Mcp])
    {
        return Err(NormalizeError::InvalidIdentity);
    }
    if value.status != MeasurementStatus::Conflict
        && value.event_id
            != opaque_id(&[
                &value.origin_id,
                &slot(value.optimizer, value.before.component),
            ])
    {
        return Err(NormalizeError::InvalidIdentity);
    }
    validate_reading(&value.before)?;
    validate_reading(&value.after)?;
    value.provider_usage.validate()?;
    if let Some(stamp) = &value.timestamp_utc {
        let parsed =
            OffsetDateTime::parse(stamp, &Rfc3339).map_err(|_| NormalizeError::InvalidTimestamp)?;
        if parsed.offset() != UtcOffset::UTC {
            return Err(NormalizeError::InvalidTimestamp);
        }
    }
    if value.status == MeasurementStatus::Measured {
        let (Some(before), Some(after)) = (value.before.tokens, value.after.tokens) else {
            return Err(NormalizeError::InvalidCounter);
        };
        let saved = before as i64 - after as i64;
        let percent = (before > 0).then(|| 100.0 * saved as f64 / before as f64);
        if value.timestamp_utc.is_none()
            || value.before.basis != value.after.basis
            || value.before.basis.kind == CounterKind::Unknown
            || value.before.basis.tokenizer.is_none()
            || value.before.component == Component::Unknown
            || value.before.component != value.after.component
            || value.saved_tokens != Some(saved)
            || value.saved_percent != percent
            || value.main_metric_eligible
                != (value.optimizer == Optimizer::Headroom
                    && input_component(value.before.component))
        {
            return Err(NormalizeError::InvalidBasis);
        }
    } else if value.main_metric_eligible
        || value.saved_tokens.is_some()
        || value.saved_percent.is_some()
    {
        return Err(NormalizeError::InvalidBasis);
    }
    Ok(())
}

#[derive(Deserialize)]
struct RequestCounts {
    total: Option<u64>,
}

#[derive(Deserialize)]
struct EngineSnapshot {
    recent_requests: Option<Rows>,
    request_logs: Option<Rows>,
    requests: Option<RequestCounts>,
}

#[derive(Deserialize)]
struct OwnedUsageSnapshot {
    schema_version: u8,
    runtime_generation: String,
    surface: String,
    records: Vec<UsageRecord>,
}

#[derive(Deserialize)]
struct UsageRecord {
    surface: Option<String>,
    client_status: Option<u16>,
    failed: Option<bool>,
    request_id: String,
    truncated: bool,
    attempts: Vec<UsageAttempt>,
    local_input: Option<LocalInputPair>,
    compression_status: Option<String>,
}

#[derive(Deserialize)]
struct LocalInputPair {
    before: u64,
    after: u64,
    counter: String,
}

impl LocalInputPair {
    fn readings(&self) -> Option<(Reading, Reading)> {
        if self.before > MAX_TOKEN_COUNT
            || self.after > MAX_TOKEN_COUNT
            || !matches!(
                self.counter.as_str(),
                "headroom_estimator"
                    | "o200k_base"
                    | "cl100k_base"
                    | "p50k_base"
                    | "r50k_base"
                    | "gpt2"
            )
        {
            return None;
        }
        let reading = |tokens| Reading {
            tokens: Some(tokens),
            basis: Basis {
                kind: CounterKind::LocalEstimate,
                tokenizer: Some(format!("{WS_INPUT_BASIS_PREFIX}{}", self.counter)),
            },
            component: Component::WholeInput,
        };
        Some((reading(self.before), reading(self.after)))
    }
}

#[derive(Deserialize)]
struct UsageAttempt {
    status: Option<u16>,
    completed: Option<bool>,
    usage: Option<AttemptCounters>,
}

#[derive(Deserialize)]
struct AttemptCounters {
    input_tokens: Option<u64>,
    cache_read_input_tokens: Option<u64>,
    cache_creation_input_tokens: Option<u64>,
    output_tokens: Option<u64>,
}

struct CapturedUsage {
    counters: ProviderUsage,
    failed: bool,
    local_input: Option<LocalInputPair>,
    compression_status: Option<CompressionStatus>,
}

impl UsageRecord {
    fn totals(&self, surface: &str) -> ProviderUsage {
        if self.truncated
            || !(1..=16).contains(&self.attempts.len())
            || !matches!(
                surface,
                "anthropic_messages"
                    | "openai_responses"
                    | "openai_responses_ws"
                    | "openai_chat_completions"
            )
        {
            return ProviderUsage::default();
        }
        let sum = |count: fn(&AttemptCounters) -> Option<u64>| {
            self.attempts
                .iter()
                .try_fold(0u64, |total, attempt| {
                    let successful = if surface == "openai_responses_ws" {
                        attempt.completed == Some(true)
                    } else {
                        attempt
                            .status
                            .is_some_and(|status| (200..300).contains(&status))
                    };
                    if !successful {
                        return None;
                    }
                    total.checked_add(count(attempt.usage.as_ref()?)?)
                })
                .filter(|&value| value <= MAX_TOKEN_COUNT)
        };
        let reported_input = sum(|usage| usage.input_tokens);
        let cached_input = sum(|usage| usage.cache_read_input_tokens);
        let cache_write_input = sum(|usage| usage.cache_creation_input_tokens);
        let input = if surface == "anthropic_messages" {
            (|| {
                let input = reported_input? + cached_input? + cache_write_input?;
                (input <= MAX_TOKEN_COUNT).then_some(input)
            })()
        } else {
            reported_input
        };
        ProviderUsage {
            input,
            output: sum(|usage| usage.output_tokens),
            cached_input,
            cache_write_input,
            upstream_attempts: Some(self.attempts.len() as u64),
            ..ProviderUsage::default()
        }
    }
}

#[derive(Deserialize)]
struct RawRow {
    model: Option<String>,
    provider: Option<String>,
    request_id: Option<String>,
    timestamp: Option<String>,
    input_tokens_original: Option<u64>,
    input_tokens_optimized: Option<u64>,
    total_latency_ms: Option<f64>,
    optimization_latency_ms: Option<f64>,
    cache_hit: Option<bool>,
    #[serde(default)]
    error: ErrorPresence,
    #[serde(default)]
    transforms_applied: TransformCount,
}

impl RawRow {
    fn metadata(&self) -> RequestMetadata {
        RequestMetadata {
            total_ms: duration(self.total_latency_ms),
            optimization_ms: duration(self.optimization_latency_ms),
            first_token_ms: None,
            outcome: self.error.0,
            cache_reported_hit: self.cache_hit,
            transforms_count: self.transforms_applied.0,
            compression_status: None,
            conflicted: false,
        }
    }
}

struct Rows(Vec<RawRow>);

impl<'de> Deserialize<'de> for Rows {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        struct BoundedRows;
        impl<'de> serde::de::Visitor<'de> for BoundedRows {
            type Value = Rows;
            fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
                f.write_str("a bounded request list")
            }
            fn visit_seq<A: serde::de::SeqAccess<'de>>(self, mut seq: A) -> Result<Rows, A::Error> {
                let mut values = Vec::new();
                while let Some(value) = seq.next_element()? {
                    if values.len() == MAX_OBSERVATIONS {
                        return Err(serde::de::Error::custom("request limit"));
                    }
                    values.push(value);
                }
                Ok(Rows(values))
            }
        }
        deserializer.deserialize_seq(BoundedRows)
    }
}

fn unverified_reading(tokens: Option<u64>) -> Reading {
    Reading {
        tokens,
        basis: Basis {
            kind: CounterKind::Unknown,
            tokenizer: None,
        },
        component: Component::Unknown,
    }
}

pub fn project_headroom_041(
    payload: &[u8],
    runtime_generation: &str,
    engine_version: &str,
    source: Source,
) -> Result<EngineProjection, NormalizeError> {
    project_headroom(
        payload,
        runtime_generation,
        engine_version,
        source,
        &BTreeMap::new(),
    )
}

/// Usage bytes come only from the authenticated, currently owned engine.
pub(crate) fn project_owned_headroom_041(
    payload: &[u8],
    usage_payload: Option<&[u8]>,
    runtime_generation: &str,
) -> Result<EngineProjection, NormalizeError> {
    let snapshot = usage_payload
        .filter(|body| body.len() <= MAX_SNAPSHOT_BYTES)
        .and_then(|body| serde_json::from_slice::<OwnedUsageSnapshot>(body).ok())
        .filter(|snapshot| {
            ((snapshot.schema_version == 1 && snapshot.surface == "anthropic_messages")
                || (snapshot.schema_version == 2 && snapshot.surface == "provider_usage"))
                && snapshot.runtime_generation == runtime_generation
                && snapshot.records.len() <= 64
        });
    let Some(snapshot) = snapshot else {
        return project_headroom_041(
            payload,
            runtime_generation,
            crate::runtime::manager::EXPECTED_ENGINE_VERSION,
            Source::Proxy,
        );
    };
    let mut usage = BTreeMap::new();
    for record in snapshot.records {
        if valid_label(&record.request_id) {
            let surface = match (snapshot.schema_version, record.surface.as_deref()) {
                (1, None | Some("anthropic_messages")) => "anthropic_messages",
                (2, Some(surface)) => surface,
                _ => "",
            };
            let totals = record.totals(surface);
            let failed = record
                .client_status
                .is_some_and(|status| (400..600).contains(&status))
                || surface == "openai_responses_ws" && record.failed == Some(true);
            let local_input = if surface == "openai_responses_ws"
                && record.client_status.is_none()
                && record.failed == Some(false)
                && totals.upstream_attempts == Some(1)
                && totals.input.is_some_and(|input| input > 0)
                && totals.output.is_some()
            {
                record.local_input
            } else {
                None
            };
            let compression_status = if surface == "openai_responses_ws"
                && !failed
                && !record.truncated
                && totals.upstream_attempts == Some(1)
                && totals.input.is_some()
                && totals.output.is_some()
                && local_input
                    .as_ref()
                    .is_none_or(|pair| pair.before == pair.after)
            {
                match record.compression_status.as_deref() {
                    Some("not_applied") => Some(CompressionStatus::NotApplied),
                    Some("timeout") => Some(CompressionStatus::Timeout),
                    _ => None,
                }
            } else {
                None
            };
            usage
                .entry(record.request_id)
                .and_modify(|entry: &mut CapturedUsage| {
                    entry.counters = ProviderUsage::conflict();
                    entry.failed |= failed;
                    entry.local_input = None;
                    entry.compression_status = None;
                })
                .or_insert(CapturedUsage {
                    counters: totals,
                    failed,
                    local_input,
                    compression_status,
                });
        }
    }
    project_headroom(
        payload,
        runtime_generation,
        crate::runtime::manager::EXPECTED_ENGINE_VERSION,
        Source::Proxy,
        &usage,
    )
}

fn project_headroom(
    payload: &[u8],
    runtime_generation: &str,
    engine_version: &str,
    source: Source,
    usage: &BTreeMap<String, CapturedUsage>,
) -> Result<EngineProjection, NormalizeError> {
    if !matches!(
        engine_version,
        "0.41.0" | "0.44.0" | crate::runtime::manager::EXPECTED_ENGINE_VERSION
    ) {
        return Err(NormalizeError::UnsupportedEngineVersion);
    }
    generation(runtime_generation)?;
    if payload.len() > MAX_SNAPSHOT_BYTES {
        return Err(NormalizeError::TooLarge);
    }
    let snapshot: EngineSnapshot =
        serde_json::from_slice(payload).map_err(|_| NormalizeError::InvalidPayload)?;
    let reported_request_count = snapshot.requests.as_ref().and_then(|r| r.total);
    validate_count(reported_request_count)?;
    let rows = snapshot
        .recent_requests
        .as_ref()
        .or(snapshot.request_logs.as_ref());
    if rows.is_none() && snapshot.requests.is_none() {
        return Err(NormalizeError::InvalidPayload);
    }
    let aggregate_only = rows.is_none();
    let mut unidentified_rows = 0;
    let mut observations = Vec::new();
    let mut secondary: BTreeMap<(&str, &str), Vec<&RawRow>> = BTreeMap::new();
    if snapshot.recent_requests.is_some() {
        if let Some(logs) = &snapshot.request_logs {
            for row in &logs.0 {
                if let (Some(id), Some(stamp)) =
                    (row.request_id.as_deref(), row.timestamp.as_deref())
                {
                    secondary.entry((id, stamp)).or_default().push(row);
                }
            }
        }
    }
    for row in rows.into_iter().flat_map(|rows| &rows.0) {
        let Some(request_id) = row.request_id.as_ref().filter(|id| !id.is_empty()) else {
            unidentified_rows += 1;
            continue;
        };
        let mut metadata = row.metadata();
        if let Some(logs) = row
            .timestamp
            .as_deref()
            .and_then(|stamp| secondary.get(&(request_id.as_str(), stamp)))
        {
            for log in logs {
                if row
                    .model
                    .as_ref()
                    .zip(log.model.as_ref())
                    .is_none_or(|(a, b)| a == b)
                {
                    metadata.merge(&log.metadata());
                }
            }
        }
        let capture = usage.get(request_id);
        if !metadata.conflicted && capture.is_some_and(|capture| capture.failed) {
            metadata.outcome = super::request_metadata::Outcome::ErrorReported;
        }
        if !metadata.conflicted {
            metadata.compression_status = capture.and_then(|capture| capture.compression_status);
        }
        let (before, after) = capture
            .and_then(|capture| capture.local_input.as_ref())
            .and_then(LocalInputPair::readings)
            .unwrap_or_else(|| {
                (
                    unverified_reading(row.input_tokens_original),
                    unverified_reading(row.input_tokens_optimized),
                )
            });
        observations.push(Observation {
            metadata,
            attribution: Attribution::observed(row.model.as_deref(), row.provider.as_deref()),
            runtime_generation: runtime_generation.into(),
            request_id: request_id.clone(),
            source,
            // A raw MCP ID/tag cannot attest ownership of a proxy request.
            proxy_request_id: None,
            timestamp_utc: row.timestamp.clone(),
            optimizer: Optimizer::Headroom,
            before,
            after,
            provider_usage: capture
                .map(|capture| capture.counters.clone())
                .unwrap_or_default(),
        });
    }
    Ok(EngineProjection {
        batch: normalize(&observations)?,
        reported_request_count,
        unidentified_rows,
        rolling_window: !aggregate_only,
        complete_traffic: false,
        aggregate_only,
    })
}
