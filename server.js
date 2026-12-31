require("dotenv").config();

const express = require("express");

const app = express();
app.set("trust proxy", 1);
app.use("/", require("./api"));

// Allow local standalone testing of the dashboard without launching the Discord bot
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Web dashboard running at http://localhost:${port}`);
  });
}

module.exports = app;
