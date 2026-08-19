const { io } = require("socket.io-client");

const socket = io("http://localhost:5000");

socket.on("connect", () => {
  console.log("Connected to backend! Socket ID:", socket.id);
});

socket.on("new_job_request", (data) => {
  console.log("RECEIVED new_job_request!!", data);
});

socket.on("connect_error", (err) => {
  console.error("Connection error:", err.message);
});

console.log("Attempting to connect to http://localhost:5000...");
