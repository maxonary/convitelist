import app from "./lib/createServer";
import dotenv from "dotenv";
import { refreshWhitelist } from "./helpers/whitelistSync";

dotenv.config();

const port = process.env.PORT || 3001;

// Set up unhandled rejection handler to catch RCON library errors
process.on('unhandledRejection', (reason) => {
  const errorMessage = reason instanceof Error ? reason.message : String(reason);
  if (errorMessage.includes('Not connected')) {
    // Ignore "Not connected" errors from RCON library - these are expected when server is offline
    console.warn('[UnhandledRejection] Caught RCON "Not connected" error (server may be offline) - ignoring');
    return;
  }
  console.error('[UnhandledRejection] Unhandled promise rejection:', reason);
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  void refreshWhitelist();
  setInterval(() => { void refreshWhitelist(); }, 10000).unref();
});
