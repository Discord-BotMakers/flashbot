const {
  getBotClient,
  getDashboardStats,
  getServerStatus,
} = require("../../structures/BotBridge");

/**
 * @param {import("socket.io").Server} io
 */
module.exports = (io) => {
  io.on("connection", (socket) => {
    socket.on("dashboard", () => {
      if (socket.Dashboard) clearInterval(socket.Dashboard);
      socket.Dashboard = setInterval(() => {
        const client = getBotClient();
        if (!client || !client.Ready) return;
        socket.emit("dashboard", getDashboardStats(client));
      }, 1000);
    });

    socket.on("server", (serverId) => {
      if (socket.Server) clearInterval(socket.Server);
      socket.Server = setInterval(async () => {
        const client = getBotClient();
        if (!client || !client.Ready) return;

        const status = await getServerStatus(
          serverId,
          client,
          client.botconfig.DefaultPrefix
        );
        if (status.error) {
          socket.emit("error", status.error);
          clearInterval(socket.Server);
          socket.Server = null;
          return;
        }

        socket.emit("server", status);
      }, 1000);
    });

    socket.on("disconnect", () => {
      if (socket.Dashboard) {
        clearInterval(socket.Dashboard);
        socket.Dashboard = null;
      }
      if (socket.Server) {
        clearInterval(socket.Server);
        socket.Server = null;
      }
    });
  });
};
