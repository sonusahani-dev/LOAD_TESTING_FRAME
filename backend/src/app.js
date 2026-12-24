require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createServer } = require('http');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const routes = require('./routes');
const { metricsController } = require('./controllers');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

/**
 * Load Testing Framework - Express Application
 * Main entry point for the backend server
 */

const app = express();
const httpServer = createServer(app);

// Socket.IO for real-time updates
const io = new Server(httpServer, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
    },
});

// Connect to MongoDB
connectDB();

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false, // Allow inline scripts for development
}));

// CORS
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(morgan('combined', {
    stream: {
        write: (message) => logger.info(message.trim()),
    },
}));

// Prometheus metrics endpoint (at root level for scraping)
app.get('/metrics', metricsController.getPrometheusMetrics.bind(metricsController));

// DEBUG: Log all incoming requests
app.use((req, res, next) => {
    console.log(`[DEBUG REQ] ${req.method} ${req.originalUrl}`);
    next();
});

// API routes
app.use(routes);

// Socket.IO connection handling
io.on('connection', (socket) => {
    logger.info(`Client connected: ${socket.id}`);

    // Join test room for real-time updates
    socket.on('joinTest', (testId) => {
        socket.join(`test:${testId}`);
        logger.debug(`Client ${socket.id} joined test room: ${testId}`);
    });

    // Leave test room
    socket.on('leaveTest', (testId) => {
        socket.leave(`test:${testId}`);
        logger.debug(`Client ${socket.id} left test room: ${testId}`);
    });

    socket.on('disconnect', () => {
        logger.info(`Client disconnected: ${socket.id}`);
    });
});

// Make io accessible to controllers
app.set('io', io);

// Error handling
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
    logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Load Testing Framework Backend                       ║
║                                                           ║
║   Server:     http://localhost:${PORT}                       ║
║   API:        http://localhost:${PORT}/api                   ║
║   Metrics:    http://localhost:${PORT}/metrics               ║
║   Environment: ${process.env.NODE_ENV || 'development'}                           ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received. Shutting down gracefully...');
    httpServer.close(() => {
        logger.info('Process terminated');
        process.exit(0);
    });
});

process.on('unhandledRejection', (err) => {
    logger.error(`Unhandled Rejection: ${err.message}`);
});

module.exports = { app, io };
