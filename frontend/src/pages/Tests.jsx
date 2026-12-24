import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus, FiPlay, FiEdit2, FiTrash2, FiSearch, FiFilter } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { testsApi } from '../services/api';
import './Tests.css';

function Tests() {
    const [tests, setTests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState({
        status: '',
        engine: '',
        type: '',
    });
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        pages: 0,
    });

    useEffect(() => {
        fetchTests();
    }, [pagination.page, filters]);

    const fetchTests = async () => {
        try {
            setLoading(true);
            const res = await testsApi.getAll({
                page: pagination.page,
                limit: pagination.limit,
                ...filters,
                search: searchQuery || undefined,
            });
            setTests(res.data.data || []);
            setPagination(prev => ({
                ...prev,
                ...res.data.pagination,
            }));
        } catch (error) {
            toast.error('Failed to fetch tests');
        } finally {
            setLoading(false);
        }
    };

    const handleRunTest = async (testId, e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            await testsApi.run(testId);
            toast.success('Test started successfully');
            fetchTests();
        } catch (error) {
            toast.error('Failed to start test');
        }
    };

    const handleDeleteTest = async (testId, e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this test?')) return;

        try {
            await testsApi.delete(testId);
            toast.success('Test deleted successfully');
            fetchTests();
        } catch (error) {
            toast.error('Failed to delete test');
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        fetchTests();
    };

    return (
        <div className="page tests-page">
            <div className="container">
                {/* Header */}
                <div className="page-header">
                    <div>
                        <h1>Tests</h1>
                        <p className="text-muted">Manage and run your load tests</p>
                    </div>
                    <Link to="/tests/new" className="btn btn-primary">
                        <FiPlus />
                        New Test
                    </Link>
                </div>

                {/* Filters */}
                <div className="filters-bar">
                    <form className="search-form" onSubmit={handleSearch}>
                        <FiSearch className="search-icon" />
                        <input
                            type="text"
                            placeholder="Search tests..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="form-input search-input"
                        />
                    </form>

                    <div className="filters">
                        <select
                            value={filters.engine}
                            onChange={(e) => setFilters(prev => ({ ...prev, engine: e.target.value }))}
                            className="form-select"
                        >
                            <option value="">All Engines</option>
                            <option value="k6">k6</option>
                            <option value="jmeter">JMeter</option>
                        </select>

                        <select
                            value={filters.status}
                            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                            className="form-select"
                        >
                            <option value="">All Status</option>
                            <option value="draft">Draft</option>
                            <option value="active">Active</option>
                            <option value="archived">Archived</option>
                        </select>

                        <select
                            value={filters.type}
                            onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value }))}
                            className="form-select"
                        >
                            <option value="">All Types</option>
                            <option value="smoke">Smoke</option>
                            <option value="load">Load</option>
                            <option value="stress">Stress</option>
                            <option value="spike">Spike</option>
                            <option value="soak">Soak</option>
                        </select>
                    </div>
                </div>

                {/* Tests Table */}
                <div className="table-container">
                    {loading ? (
                        <div className="table-loading">
                            <div className="spinner"></div>
                        </div>
                    ) : tests.length > 0 ? (
                        <table>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Target URL</th>
                                    <th>Engine</th>
                                    <th>Type</th>
                                    <th>Status</th>
                                    <th>Runs</th>
                                    <th>Last Run</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tests.map((test) => (
                                    <tr key={test._id}>
                                        <td>
                                            <Link to={`/tests/${test._id}`} className="test-link">
                                                {test.name}
                                            </Link>
                                        </td>
                                        <td>
                                            <span className="url-cell">{test.targetUrl}</span>
                                        </td>
                                        <td>
                                            <span className={`badge badge-${test.engine === 'k6' ? 'primary' : 'info'}`}>
                                                {test.engine}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="type-badge">{test.type}</span>
                                        </td>
                                        <td>
                                            <span className={`badge badge-${test.status === 'active' ? 'success' :
                                                    test.status === 'draft' ? 'warning' : 'secondary'
                                                }`}>
                                                {test.status}
                                            </span>
                                        </td>
                                        <td>{test.runCount || 0}</td>
                                        <td>
                                            {test.lastRunAt
                                                ? new Date(test.lastRunAt).toLocaleDateString()
                                                : 'Never'
                                            }
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    className="btn btn-icon btn-success"
                                                    title="Run Test"
                                                    onClick={(e) => handleRunTest(test._id, e)}
                                                >
                                                    <FiPlay size={16} />
                                                </button>
                                                <Link
                                                    to={`/tests/${test._id}`}
                                                    className="btn btn-icon btn-secondary"
                                                    title="Edit Test"
                                                >
                                                    <FiEdit2 size={16} />
                                                </Link>
                                                <button
                                                    className="btn btn-icon btn-danger"
                                                    title="Delete Test"
                                                    onClick={(e) => handleDeleteTest(test._id, e)}
                                                >
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="empty-table">
                            <FiFilter size={48} />
                            <h3>No tests found</h3>
                            <p>Create your first test or adjust your filters</p>
                            <Link to="/tests/new" className="btn btn-primary">
                                <FiPlus /> Create Test
                            </Link>
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {pagination.pages > 1 && (
                    <div className="pagination">
                        <button
                            className="btn btn-secondary"
                            disabled={pagination.page <= 1}
                            onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                        >
                            Previous
                        </button>
                        <span className="pagination-info">
                            Page {pagination.page} of {pagination.pages}
                        </span>
                        <button
                            className="btn btn-secondary"
                            disabled={pagination.page >= pagination.pages}
                            onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Tests;
