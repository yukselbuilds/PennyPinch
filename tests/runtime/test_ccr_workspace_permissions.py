"""Verify the Windows CCR store permissions with the packaged Python."""

import importlib.util
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

try:
    import win32security
except ImportError:
    win32security = None

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("desktop_helper", ROOT / "runtime/desktop_helper.py")
helper = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(helper)


@unittest.skipUnless(os.name == "nt" and win32security is not None, "Requires Windows and the bundled pywin32.")
class CcrWorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(dir=ROOT / "work")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.workspace = self.root / "workspace"
        self.workspace.mkdir()

    def descriptor(self, path):
        return win32security.GetNamedSecurityInfo(
            str(path), win32security.SE_FILE_OBJECT,
            win32security.OWNER_SECURITY_INFORMATION | win32security.DACL_SECURITY_INFORMATION,
        )

    def assert_owner_only(self, path):
        descriptor = self.descriptor(path)
        acl = descriptor.GetSecurityDescriptorDacl()
        self.assertEqual(acl.GetAceCount(), 1)
        self.assertEqual(acl.GetAce(0)[2], descriptor.GetSecurityDescriptorOwner())

    def test_preserves_legacy_records_and_protects_database_and_live_sidecars(self):
        legacy = self.root / "legacy.db"
        database = self.workspace / "ccr_store.db"
        with closing(sqlite3.connect(legacy)) as connection:
            connection.execute("CREATE TABLE fixture (value TEXT)")
            connection.execute("INSERT INTO fixture VALUES ('original fixture')")
            connection.commit()
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("INSERT INTO fixture VALUES ('existing WAL fixture')")
            connection.commit()
            for suffix in ("", "-wal", "-shm"):
                Path(str(database) + suffix).write_bytes(Path(str(legacy) + suffix).read_bytes())

        guard = helper._protect_ccr_workspace(self.workspace)
        try:
            self.assert_owner_only(self.workspace)
            for suffix in ("", "-wal", "-shm"):
                self.assert_owner_only(Path(str(database) + suffix))
            with closing(sqlite3.connect(database)) as connection:
                self.assertEqual(connection.execute("SELECT value FROM fixture").fetchall(),
                                 [("original fixture",), ("existing WAL fixture",)])
        finally:
            guard.Close()

        for path in (database, self.workspace / "ccr_store.db-wal", self.workspace / "ccr_store.db-shm"):
            if path.exists():
                path.unlink()
        guard = helper._protect_ccr_workspace(self.workspace)
        try:
            with closing(sqlite3.connect(database)) as connection:
                connection.execute("PRAGMA journal_mode=WAL")
                connection.execute("CREATE TABLE fixture (value TEXT)")
                connection.commit()
                for suffix in ("", "-wal", "-shm"):
                    self.assert_owner_only(Path(str(database) + suffix))
        finally:
            guard.Close()

    def test_refuses_an_external_hard_link_without_modifying_its_target(self):
        outside = self.root / "outside.txt"
        outside.write_bytes(b"outside fixture")
        before = self.descriptor(outside).GetSecurityDescriptorDacl().GetAceCount()
        os.link(outside, self.workspace / "ccr_store.db")

        with self.assertRaises(PermissionError):
            helper._protect_ccr_workspace(self.workspace)

        self.assertEqual(outside.read_bytes(), b"outside fixture")
        self.assertEqual(self.descriptor(outside).GetSecurityDescriptorDacl().GetAceCount(), before)
