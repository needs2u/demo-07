const { io } = require("socket.io-client");

const socket = io("http://localhost:5000");

socket.on("connect", () => {
  console.log("Connected to backend! Emitting test event...");
  // But wait, the backend emits to clients. Clients don't emit to clients.
  // The backend uses `io.emit`. 
  // I can just import io from server.js! No, server.js is TS.
});
