require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const connectDB = require('./db');
const initSocket = require('./socket');

const app = express();
const server = http.createServer(app);

// Init Database
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/servers', require('./routes/servers'));
app.use('/api/servers/:serverId/channels', require('./routes/channels'));
app.use('/api/channels/:channelId/messages', require('./routes/messages'));
app.use('/api/dm', require('./routes/dm'));

app.get('/', (req, res) => {
  res.send('API is running...');
});

// Initialize Socket.io
initSocket(server);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
