import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FiPlay,
    FiCheckCircle,
    FiAlertCircle,
    FiClock,
    FiTrendingUp,
    FiPlus,
    FiActivity
} from 'react-icons/fi';
import { testsApi, metricsApi } from '../services/api';
import './Dashboard.css';

function Dashboard() {
    const [stats, setStats] = useState({
        totalTests: 0,
        activeTests: 0,
        completedRuns: 0,
        failedRuns: 0,
    });
    const [recentTests, setRecentTests] = useState([]);
    const [systemHealth, setSystemHealth] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchHealth, 10000);
        return () => clearInterval(interval);
    }, []);

    const fetchData = async () => {
        try {
            const [testsRes, healthRes] = await Promise.all([
                testsApi.getAll({ limit: 5 }),
                metricsApi.getHealth(),
            ]);

            setRecentTests(testsRes.data.data || []);
            setSystemHealth(healthRes.data.data);

            // Calculate stats from tests
            const tests = testsRes.data.data || [];
            setStats({
                totalTests: testsRes.data.pagination?.total || tests.length,
                activeTests: tests.filter(t => t.status === 'active').length,
                completedRuns: tests.reduce((sum, t) => sum + (t.runCount || 0), 0),
                failedRuns: 0,
            });
        } catch (error) {
            console.error('Failed to fetch dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchHealth = async () => {
        try {
            const res = await metricsApi.getHealth();
            setSystemHealth(res.data.data);
        } catch (error) {
            console.error('Failed to fetch health:', error);
        }
    };

    if (loading) {
        return (
            <div className="page dashboard">
                <div className="container">
                    <div className="dashboard-loading">
                        <div className="spinner"></div>
                        <p>Loading dashboard...</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="page dashboard">
            <div className="container">
                {/* Header */}
                <div className="dashboard-header">
                    <div>
                        <h1>Dashboard</h1>
                        <p className="text-muted">Monitor your load testing operations</p>
                    </div>
                    <Link to="/tests/new" className="btn btn-primary">
                        <FiPlus />
                        New Test
                    </Link>
                </div>

                {/* Stats Grid */}
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon" style={{ background: 'rgba(99, 102, 241, 0.1)', color: '#818cf8' }}>
                            <FiActivity size={24} />
                        </div>
                        <div className="stat-content">
                            <span className="stat-value">{stats.totalTests}</span>
                            <span className="stat-label">Total Tests</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon" style={{ background: 'rgba(6, 182, 212, 0.1)', color: '#06b6d4' }}>
                            <FiPlay size={24} />
                        </div>
                        <div className="stat-content">
                            <span className="stat-value">{stats.activeTests}</span>
                            <span className="stat-label">Active Tests</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                            <FiCheckCircle size={24} />
                        </div>
                        <div className="stat-content">
                            <span className="stat-value">{stats.completedRuns}</span>
                            <span className="stat-label">Completed Runs</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
                            <FiAlertCircle size={24} />
                        </div>
                        <div className="stat-content">
                            <span className="stat-value">{stats.failedRuns}</span>
                            <span className="stat-label">Failed Runs</span>
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="dashboard-grid">
                    {/* Recent Tests */}
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Recent Tests</h3>
                            <Link to="/tests" className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.75rem' }}>
                                View All
                            </Link>
                        </div>

                        {recentTests.length > 0 ? (
                            <div className="tests-list">
                                {recentTests.map((test) => (
                                    <Link to={`/tests/${test._id}`} key={test._id} className="test-item">
                                        <div className="test-info">
                                            <span className="test-name">{test.name}</span>
                                            <span className="test-meta">
                                                <span className={`badge badge-${test.engine === 'k6' ? 'primary' : 'info'}`}>
                                                    {test.engine}
                                                </span>
                                                <span className="test-url">{test.targetUrl}</span>
                                            </span>
                                        </div>
                                        <div className="test-stats">
                                            <span className="test-runs">
                                                <FiTrendingUp size={14} />
                                                {test.runCount || 0} runs
                                            </span>
                                            <span className={`badge badge-${test.status === 'active' ? 'success' : 'warning'}`}>
                                                {test.status}
                                            </span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <FiActivity size={48} />
                                <h4>No tests yet</h4>
                                <p>Create your first load test to get started</p>
                                <Link to="/tests/new" className="btn btn-primary">
                                    <FiPlus /> Create Test
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* System Health */}
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">System Health</h3>
                            <span className="badge badge-success">
                                <span className="pulse"></span>
                                Online
                            </span>
                        </div>

                        <div className="health-metrics">
                            <div className="health-item">
                                <div className="health-header">
                                    <span>CPU Usage</span>
                                    <span className="health-value">{systemHealth?.system?.cpu ? `${Math.round(systemHealth.system.cpu)}%` : 'N/A'}</span>
                                </div>
                                <div className="health-bar">
                                    <div
                                        className="health-bar-fill cpu"
                                        style={{ width: `${systemHealth?.system?.cpu || 0}%` }}
                                    ></div>
                                </div>
                            </div>

                            <div className="health-item">
                                <div className="health-header">
                                    <span>Memory Usage</span>
                                    <span className="health-value">{systemHealth?.system?.memory ? `${Math.round(systemHealth.system.memory)}%` : 'N/A'}</span>
                                </div>
                                <div className="health-bar">
                                    <div
                                        className="health-bar-fill memory"
                                        style={{ width: `${systemHealth?.system?.memory || 0}%` }}
                                    ></div>
                                </div>
                            </div>

                            <div className="health-item">
                                <div className="health-header">
                                    <span>Disk Usage</span>
                                    <span className="health-value">{systemHealth?.system?.disk ? `${Math.round(systemHealth.system.disk)}%` : 'N/A'}</span>
                                </div>
                                <div className="health-bar">
                                    <div
                                        className="health-bar-fill disk"
                                        style={{ width: `${systemHealth?.system?.disk || 0}%` }}
                                    ></div>
                                </div>
                            </div>

                            <div className="services-status">
                                <h4>Services</h4>
                                <div className="services-grid">
                                    <div className={`service-item ${systemHealth?.services?.prometheus ? 'online' : 'offline'}`}>
                                        <span className="service-dot"></span>
                                        <span>Prometheus</span>
                                    </div>
                                    <div className="service-item online">
                                        <span className="service-dot"></span>
                                        <span>MongoDB</span>
                                    </div>
                                    <div className="service-item online">
                                        <span className="service-dot"></span>
                                        <span>API Server</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="quick-actions">
                    <h3>Quick Actions</h3>
                    <div className="actions-grid">
                        <Link to="/tests/new" className="action-card">
                            <FiPlus size={24} />
                            <span>Create Test</span>
                        </Link>
                        <a href="http://localhost:3001" target="_blank" rel="noopener noreferrer" className="action-card">
                            <FiTrendingUp size={24} />
                            <span>Open Grafana</span>
                        </a>
                        <a href="http://localhost:9090" target="_blank" rel="noopener noreferrer" className="action-card">
                            <FiActivity size={24} />
                            <span>Open Prometheus</span>
                        </a>
                        <Link to="/reports" className="action-card">
                            <FiClock size={24} />
                            <span>View Reports</span>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;
