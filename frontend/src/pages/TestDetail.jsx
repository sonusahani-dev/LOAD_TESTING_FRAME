import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FiPlay,
    FiStopCircle,
    FiEdit2,
    FiTrash2,
    FiArrowLeft,
    FiClock,
    FiActivity,
    FiCheckCircle,
    FiXCircle,
    FiExternalLink
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { testsApi } from '../services/api';
import './TestDetail.css';

function TestDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [test, setTest] = useState(null);
    const [runs, setRuns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [running, setRunning] = useState(false);

    useEffect(() => {
        if (id) {
            fetchTest();
            fetchRuns();
        }
    }, [id]);

    const fetchTest = async () => {
        try {
            const res = await testsApi.getById(id);
            setTest(res.data.data || res.data);
        } catch (error) {
            toast.error('Failed to load test');
            console.error('Fetch test error:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchRuns = async () => {
        try {
            const res = await testsApi.getRuns(id, { limit: 10 });
            setRuns(res.data.data || []);
        } catch (error) {
            console.error('Fetch runs error:', error);
        }
    };

    const handleRun = async () => {
        setRunning(true);
        try {
            await testsApi.run(id);
            toast.success('Test started!');
            fetchRuns();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to start test');
        } finally {
            setRunning(false);
        }
    };

    const handleStop = async () => {
        try {
            await testsApi.stop(id);
            toast.success('Test stopped');
            fetchRuns();
        } catch (error) {
            toast.error('Failed to stop test');
        }
    };

    const handleDelete = async () => {
        if (!confirm('Are you sure you want to delete this test?')) return;

        try {
            await testsApi.delete(id);
            toast.success('Test deleted');
            navigate('/tests');
        } catch (error) {
            toast.error('Failed to delete test');
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'completed': return 'success';
            case 'running': return 'info';
            case 'failed': return 'danger';
            case 'pending': return 'warning';
            default: return 'secondary';
        }
    };

    if (loading) {
        return (
            <div className="page test-detail-page">
                <div className="container">
                    <div className="loading-state">
                        <div className="spinner"></div>
                        <p>Loading test...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!test) {
        return (
            <div className="page test-detail-page">
                <div className="container">
                    <div className="empty-state">
                        <h2>Test not found</h2>
                        <p>The test you're looking for doesn't exist or was deleted.</p>
                        <Link to="/tests" className="btn btn-primary">
                            <FiArrowLeft /> Back to Tests
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="page test-detail-page">
            <div className="container">
                {/* Header */}
                <div className="page-header">
                    <div className="header-left">
                        <Link to="/tests" className="back-link">
                            <FiArrowLeft /> Back to Tests
                        </Link>
                        <h1>{test.name}</h1>
                        <div className="header-meta">
                            <span className={`badge badge-${test.engine === 'k6' ? 'primary' : 'info'}`}>
                                {test.engine}
                            </span>
                            <span className="badge badge-secondary">{test.type}</span>
                            <span className={`badge badge-${test.status === 'active' ? 'success' : 'warning'}`}>
                                {test.status}
                            </span>
                        </div>
                    </div>
                    <div className="header-actions">
                        <button
                            className="btn btn-success"
                            onClick={handleRun}
                            disabled={running}
                        >
                            <FiPlay /> {running ? 'Starting...' : 'Run Test'}
                        </button>
                        <button className="btn btn-secondary" onClick={handleStop}>
                            <FiStopCircle /> Stop
                        </button>
                        <button className="btn btn-danger" onClick={handleDelete}>
                            <FiTrash2 /> Delete
                        </button>
                    </div>
                </div>

                {/* Test Info */}
                <div className="detail-grid">
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Configuration</h3>
                        </div>
                        <div className="config-list">
                            <div className="config-item">
                                <span className="config-label">Target URL</span>
                                <span className="config-value">{test.targetUrl}</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Virtual Users</span>
                                <span className="config-value">{test.config?.virtualUsers || 10}</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Duration</span>
                                <span className="config-value">{test.config?.duration || 60}s</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Ramp Up</span>
                                <span className="config-value">{test.config?.rampUp || 10}s</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">HTTP Method</span>
                                <span className="config-value">{test.config?.method || 'GET'}</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Total Runs</span>
                                <span className="config-value">{test.runCount || 0}</span>
                            </div>
                        </div>
                    </div>

                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Thresholds</h3>
                        </div>
                        <div className="config-list">
                            <div className="config-item">
                                <span className="config-label">P95 Response Time</span>
                                <span className="config-value">&lt; {test.config?.thresholds?.responseTime?.p95 || 500}ms</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">P99 Response Time</span>
                                <span className="config-value">&lt; {test.config?.thresholds?.responseTime?.p99 || 1000}ms</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Max Error Rate</span>
                                <span className="config-value">{((test.config?.thresholds?.errorRate || 0.1) * 100).toFixed(0)}%</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Test Runs */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Recent Runs</h3>
                    </div>

                    {runs.length > 0 ? (
                        <div className="runs-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Run #</th>
                                        <th>Status</th>
                                        <th>Started</th>
                                        <th>Duration</th>
                                        <th>Requests</th>
                                        <th>Error Rate</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {runs.map((run) => (
                                        <tr key={run._id}>
                                            <td>#{run.runNumber}</td>
                                            <td>
                                                <span className={`badge badge-${getStatusColor(run.status)}`}>
                                                    {run.status === 'completed' && <FiCheckCircle size={12} />}
                                                    {run.status === 'failed' && <FiXCircle size={12} />}
                                                    {run.status === 'running' && <FiActivity size={12} />}
                                                    {run.status}
                                                </span>
                                            </td>
                                            <td>
                                                {run.startedAt
                                                    ? new Date(run.startedAt).toLocaleString()
                                                    : 'Pending'}
                                            </td>
                                            <td>{run.durationFormatted || '-'}</td>
                                            <td>{run.summary?.totalRequests || '-'}</td>
                                            <td>
                                                {run.summary?.errorRate != null
                                                    ? `${(run.summary.errorRate * 100).toFixed(2)}%`
                                                    : '-'}
                                            </td>
                                            <td>
                                                <Link
                                                    to={`/reports/${run._id}`}
                                                    className="btn btn-icon btn-secondary"
                                                    title="View Report"
                                                >
                                                    <FiExternalLink size={14} />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="empty-runs">
                            <FiClock size={48} />
                            <h4>No runs yet</h4>
                            <p>Click "Run Test" to start your first load test</p>
                        </div>
                    )}
                </div>

                {/* Description */}
                {test.description && (
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Description</h3>
                        </div>
                        <p className="description-text">{test.description}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default TestDetail;
