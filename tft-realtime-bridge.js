const http = require("http");
const { Server } = require("socket.io");

module.exports = function(app) {
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: "*" } });
  const players = {};

  io.on("connection", (socket) => {
    socket.on("register_player", (data) => {
      const code = String(data.shortCode).trim();
      socket.join("player_" + code);
      socket.playerCode = code;
      players[code] = {
        shortCode: code,
        deviceName: data.deviceName || "Telugu Focus TV #" + code,
        status: "online",
        settings: players[code]?.settings || { volume: 100, orientation: "landscape", tickerText: "Telugu Focus TV", showTicker: true }
      };
      io.emit("player_status_update", players[code]);
    });

    socket.on("admin_get_player", (code) => {
      socket.emit("admin_player_data", { shortCode: String(code), player: players[String(code)] || null });
    });

    socket.on("admin_update_player_settings", ({ shortCode, settings }) => {
      const code = String(shortCode);
      if (!players[code]) players[code] = { shortCode: code, settings: {} };
      players[code].settings = { ...players[code].settings, ...settings };
      io.to("player_" + code).emit("apply_player_settings", players[code].settings);
      io.emit("admin_player_data", { shortCode: code, player: players[code] });
    });

    socket.on("admin_broadcast_ads_update", (data) => io.emit("sync_latest_ads", data));
    socket.on("admin_request_screen_share", (code) => io.to("player_" + code).emit("start_screen_share_stream"));
    socket.on("player_screen_frame", ({ shortCode, imageBase64 }) => io.emit("live_screen_" + shortCode, imageBase64));
    socket.on("admin_stop_screen_share", (code) => io.to("player_" + code).emit("stop_screen_share_stream"));

    socket.on("disconnect", () => {
      if (socket.playerCode && players[socket.playerCode]) {
        players[socket.playerCode].status = "offline";
        io.emit("player_status_update", players[socket.playerCode]);
      }
    });
  });

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => console.log("TFT Sync Active on " + PORT));
};