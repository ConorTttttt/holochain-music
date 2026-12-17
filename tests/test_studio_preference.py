"""Studio visibility is a profile preference independent of hosting."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

from holochain_music.app import AppError, MusicApp
from holochain_music.server import routes


class StudioPreference(TestCase):
    def test_persistence_and_validation(self):
        with TemporaryDirectory() as tmp:
            app = MusicApp.__new__(MusicApp)
            app.paths = SimpleNamespace(settings_file=Path(tmp) / 'settings.json')
            app.player = Mock()
            app.settings = app._load_settings()
            save = routes(app)['POST', '/api/settings']
            self.assertTrue(app.settings['show_artist_studio'])
            before = app.settings.copy()
            self.assertFalse(save({'show_artist_studio': False})['restart_required'])
            self.assertEqual(app._load_settings(), dict(before, show_artist_studio=False))
            with self.assertRaises(AppError):
                save({'show_artist_studio': 'false'})
            with patch('holochain_music.app._atomic_json', side_effect=OSError):
                with self.assertRaises(OSError):
                    save({'show_artist_studio': True})
            self.assertFalse(app.settings['show_artist_studio'])
            save({'show_artist_studio': True})
            self.assertEqual(app._load_settings(), before)
