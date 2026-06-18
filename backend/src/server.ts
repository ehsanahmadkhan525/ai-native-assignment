import { createApp } from "./app";
import { userService } from "./services/userService";

const PORT = Number(process.env.PORT) || 3000;

const app = createApp();

// Background task: proactively sweep expired (stale) cache entries every 30s.
// (Entries also expire lazily on read; this keeps memory tidy between reads.)
userService.startSweeper(30_000);

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
