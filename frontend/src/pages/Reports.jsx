import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    FiFileText,
    FiDownload,
    FiArrowLeft,
    FiClock,
    FiCheckCircle,
    FiXCircle,
    FiActivity
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { reportsApi, testsApi } from '../services/api';
import './Reports.css';

function Reports() {
    const { runId } = useParams();
    const [report, setReport] = useState(null);
    const [recentRuns, setRecentRuns] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (runId) {
            fetchReport();
        } else {
            fetchRecentRuns();
        }
    }, [runId]);

    const fetchReport = async () => {
        try {
            const res = await reportsApi.generate(runId, 'json');
            setReport(res.data.data || res.data);
        } catch (error) {
            console.error('Fetch report error:', error);
            toast.error('Failed to load report');
        } finally {
            setLoading(false);
        }
    };

    const fetchRecentRuns = async () => {
        try {
            // Get all tests first
            const testsRes = await testsApi.getAll({ limit: 5 });
            const tests = testsRes.data.data || [];

            // Get runs for each test
            const allRuns = [];
            for (const test of tests) {
                const runsRes = await testsApi.getRuns(test._id, { limit: 3 });
                const runs = runsRes.data.data || [];
                allRuns.push(...runs.map(run => ({ ...run, testName: test.name })));
            }

            // Sort by date
            allRuns.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setRecentRuns(allRuns.slice(0, 10));
        } catch (error) {
            console.error('Fetch runs error:', error);
        } finally {
            setLoading(false);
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

    const handleDownload = async (format) => {
        if (!runId) return;

        try {
            const res = await reportsApi.generate(runId, format);
            // For JSON, download as file
            const blob = new Blob([JSON.stringify(res.data.data || res.data, null, 2)], { type: 'application/json' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `report_${runId}.${format}`;
            a.click();
            toast.success(`Downloaded report as ${format.toUpperCase()}`);
        } catch (error) {
            toast.error('Failed to download report');
        }
    };

    if (loading) {
        return (
            <div className="page reports-page">
                <div className="container">
                    <div className="loading-state">
                        <div className="spinner"></div>
                        <p>Loading reports...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Report Detail View
    if (runId && report) {
        return (
            <div className="page reports-page">
                <div className="container">
                    <div className="page-header">
                        <div className="header-left">
                            <Link to="/reports" className="back-link">
                                <FiArrowLeft /> Back to Reports
                            </Link>
                            <h1>Test Run Report</h1>
                            <div className="header-meta">
                                <span className={`badge badge-${getStatusColor(report.status)}`}>
                                    {report.status}
                                </span>
                                <span className="text-muted">Run #{report.runNumber}</span>
                            </div>
                        </div>
                        <div className="header-actions">
                            <button className="btn btn-secondary" onClick={() => handleDownload('json')}>
                                <FiDownload /> Download JSON
                            </button>
                        </div>
                    </div>

                    {/* Report Summary */}
                    <div className="stats-grid">
                        <div className="stat-card">
                            <div className="stat-value">{report.summary?.totalRequests || 0}</div>
                            <div className="stat-label">Total Requests</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-value">
                                {report.summary?.responseTime?.avg?.toFixed(0) || '-'}ms
                            </div>
                            <div className="stat-label">Avg Response Time</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-value">
                                {((report.summary?.errorRate || 0) * 100).toFixed(2)}%
                            </div>
                            <div className="stat-label">Error Rate</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-value">
                                {report.summary?.successfulRequests || 0}
                            </div>
                            <div className="stat-label">Successful</div>
                        </div>
                    </div>

                    {/* Report Details */}
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Configuration</h3>
                        </div>
                        <div className="config-list">
                            <div className="config-item">
                                <span className="config-label">Target URL</span>
                                <span className="config-value">{report.configSnapshot?.targetUrl || '-'}</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Virtual Users</span>
                                <span className="config-value">{report.configSnapshot?.virtualUsers || '-'}</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Duration</span>
                                <span className="config-value">{report.configSnapshot?.duration || '-'}s</span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Started At</span>
                                <span className="config-value">
                                    {report.startedAt ? new Date(report.startedAt).toLocaleString() : '-'}
                                </span>
                            </div>
                            <div className="config-item">
                                <span className="config-label">Completed At</span>
                                <span className="config-value">
                                    {report.completedAt ? new Date(report.completedAt).toLocaleString() : '-'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Error Info */}
                    {report.error && (
                        <div className="card error-card">
                            <div className="card-header">
                                <h3 className="card-title">Error Details</h3>
                            </div>
                            <pre className="error-content">{report.error.message}</pre>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Reports List View
    return (
        <div className="page reports-page">
            <div className="container">
                <div className="page-header">
                    <div>
                        <h1>Reports</h1>
                        <p className="text-muted">View and download test run reports</p>
                    </div>
                </div>

                {recentRuns.length > 0 ? (
                    <div className="card">
                        <div className="card-header">
                            <h3 className="card-title">Recent Test Runs</h3>
                        </div>
                        <div className="runs-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Test Name</th>
                                        <th>Run #</th>
                                        <th>Status</th>
                                        <th>Started</th>
                                        <th>Requests</th>
                                        <th>Error Rate</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentRuns.map((run) => (
                                        <tr key={run._id}>
                                            <td>{run.testName || 'Unknown'}</td>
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
                                            <td>{run.summary?.totalRequests || '-'}</td>
                                            <td>
                                                {run.summary?.errorRate != null
                                                    ? `${(run.summary.errorRate * 100).toFixed(2)}%`
                                                    : '-'}
                                            </td>
                                            <td>
                                                <Link
                                                    to={`/reports/${run._id}`}
                                                    className="btn btn-sm btn-secondary"
                                                >
                                                    <FiFileText size={14} /> View Report
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <div className="card empty-state">
                        <FiClock size={48} />
                        <h4>No test runs yet</h4>
                        <p>Run a load test to generate reports</p>
                        <Link to="/tests/new" className="btn btn-primary">
                            Create New Test
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Reports;
