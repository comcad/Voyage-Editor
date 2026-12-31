import path from 'path';
import { fileURLToPath } from 'url';
import { ConfigMgr } from './configmgr.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

/** server.js's settings from conf/editor.conf. Keys and defaults match conf/editor.conf.dist. */
export const EditorConfigs = {
  get HOST() { return ConfigMgr.getString('Editor.Host', '0.0.0.0'); },
  get PORT() {
    const port = ConfigMgr.getInt('Editor.Port', 3011);
    if (port >= 1 && port <= 65535) return port;
    console.warn(`Config key Editor.Port = ${port} isn't a port (1-65535); defaulting to 3011`);
    return 3011;
  },
  /** The password to sign in with; without one only the machine itself is let in. */
  get PASSWORD() { return ConfigMgr.getString('Editor.Password', ''); },
  /** The assets folder the Voyage extractor made, shared with Voyage-Client and Voyage-Server. */
  get ASSETS_DIR() { return path.resolve(ROOT, ConfigMgr.getString('Editor.AssetsDir', '../voyage-assets')); },
  /** Where the game client answers, for looking at what players really get; '' when nobody said. */
  get CLIENT_URL() { const u = ConfigMgr.getString('Editor.ClientUrl', '').trim(); return /^https?:\/\//.test(u) ? u : ''; },
  /** Where the game server's admin port answers, for what the game has of its own; with nothing said, this machine, then the one running Docker. */
  /** Where players open the game, for the UI tab's running interface: '' for port 3000 of the host the editor is opened at. */
  get GAME_URL() { const u = ConfigMgr.getString('Editor.GameUrl', '').trim(); return /^https?:\/\//.test(u) ? u.replace(/\/+$/, '') : ''; },
  get SERVER_URLS() { const u = ConfigMgr.getString('Editor.ServerUrl', '').trim(); return /^https?:\/\//.test(u) ? [u] : ['http://127.0.0.1:8585', 'http://host.docker.internal:8585']; },
  /** Where the editor keeps its drafts, what it has published and the pictures brought in. */
  get DATA_DIR() { return path.resolve(ROOT, ConfigMgr.getString('Editor.DataDir', 'data')); },
};
