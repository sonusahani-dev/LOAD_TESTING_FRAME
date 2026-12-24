import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSave, FiX, FiPlay } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { testsApi } from '../services/api';
import './CreateTest.css';

function CreateTest() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        targetUrl: '',
        engine: 'k6',
        type: 'load',
        config: {
            virtualUsers: 10,
            duration: 60,
            rampUp: 10,
            method: 'GET',
            thresholds: {
                responseTime: { p95: 500, p99: 1000 },
                errorRate: 0.1,
            },
        },
        status: 'draft',
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (name.includes('.')) {
            const [parent, child, subchild] = name.split('.');
            if (subchild) {
                setFormData(prev => ({
                    ...prev,
                    [parent]: {
                        ...prev[parent],
                        [child]: {
                            ...prev[parent][child],
                            [subchild]: value,
                        },
                    },
                }));
            } else {
                setFormData(prev => ({
                    ...prev,
                    [parent]: {
                        ...prev[parent],
                        [child]: value,
                    },
                }));
            }
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value,
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // Convert numeric fields
            const data = {
                ...formData,
                config: {
                    ...formData.config,
                    virtualUsers: parseInt(formData.config.virtualUsers),
                    duration: parseInt(formData.config.duration),
                    rampUp: parseInt(formData.config.rampUp),
                    thresholds: {
                        responseTime: {
                            p95: parseInt(formData.config.thresholds.responseTime.p95),
                            p99: parseInt(formData.config.thresholds.responseTime.p99),
                        },
                        errorRate: parseFloat(formData.config.thresholds.errorRate),
                    },
                },
            };

            const res = await testsApi.create(data);
            toast.success('Test created successfully');
            navigate(`/tests/${res.data.data._id}`);
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to create test');
        } finally {
            setLoading(false);
        }
    };

    const handleSaveAndRun = async (e) => {
        e.preventDefault();

        // Validate required fields
        if (!formData.name.trim()) {
            toast.error('Test name is required');
            return;
        }
        if (!formData.targetUrl.trim()) {
            toast.error('Target URL is required');
            return;
        }

        setLoading(true);

        try {
            const data = {
                ...formData,
                status: 'active',
                config: {
                    ...formData.config,
                    virtualUsers: parseInt(formData.config.virtualUsers) || 10,
                    duration: parseInt(formData.config.duration) || 60,
                    rampUp: parseInt(formData.config.rampUp) || 10,
                    thresholds: {
                        responseTime: {
                            p95: parseInt(formData.config.thresholds?.responseTime?.p95) || 500,
                            p99: parseInt(formData.config.thresholds?.responseTime?.p99) || 1000,
                        },
                        errorRate: parseFloat(formData.config.thresholds?.errorRate) || 0.1,
                    },
                },
            };

            console.log('Creating test with data:', data);
            const res = await testsApi.create(data);
            console.log('Create response:', res);

            const testId = res.data?.data?._id || res.data?._id;

            if (!testId) {
                throw new Error('Test was created but ID was not returned');
            }

            // Try to run the test
            try {
                await testsApi.run(testId);
                toast.success('Test created and started successfully!');
            } catch (runError) {
                console.warn('Test created but failed to start:', runError);
                toast.success('Test created! (Could not auto-start - k6 may not be installed)');
            }

            navigate(`/tests/${testId}`);
        } catch (error) {
            console.error('Save and run error:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Failed to create test';
            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page create-test-page">
            <div className="container">
                <div className="page-header">
                    <div>
                        <h1>Create New Test</h1>
                        <p className="text-muted">Configure your load test parameters</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="test-form">
                    <div className="form-grid">
                        {/* Basic Info */}
                        <div className="card">
                            <div className="card-header">
                                <h3 className="card-title">Basic Information</h3>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Test Name *</label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="form-input"
                                    placeholder="e.g., Homepage Load Test"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    className="form-textarea"
                                    placeholder="Describe the purpose of this test..."
                                    rows={3}
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Target URL *</label>
                                <input
                                    type="url"
                                    name="targetUrl"
                                    value={formData.targetUrl}
                                    onChange={handleChange}
                                    className="form-input"
                                    placeholder="https://api.example.com/endpoint"
                                    required
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Engine</label>
                                    <select
                                        name="engine"
                                        value={formData.engine}
                                        onChange={handleChange}
                                        className="form-select"
                                    >
                                        <option value="k6">k6</option>
                                        <option value="jmeter">JMeter</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Test Type</label>
                                    <select
                                        name="type"
                                        value={formData.type}
                                        onChange={handleChange}
                                        className="form-select"
                                    >
                                        <option value="smoke">Smoke</option>
                                        <option value="load">Load</option>
                                        <option value="stress">Stress</option>
                                        <option value="spike">Spike</option>
                                        <option value="soak">Soak</option>
                                        <option value="custom">Custom</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">HTTP Method</label>
                                    <select
                                        name="config.method"
                                        value={formData.config.method}
                                        onChange={handleChange}
                                        className="form-select"
                                    >
                                        <option value="GET">GET</option>
                                        <option value="POST">POST</option>
                                        <option value="PUT">PUT</option>
                                        <option value="PATCH">PATCH</option>
                                        <option value="DELETE">DELETE</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Load Configuration */}
                        <div className="card">
                            <div className="card-header">
                                <h3 className="card-title">Load Configuration</h3>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Virtual Users</label>
                                    <input
                                        type="number"
                                        name="config.virtualUsers"
                                        value={formData.config.virtualUsers}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="1"
                                        max="10000"
                                    />
                                    <span className="form-hint">Number of concurrent users</span>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Duration (seconds)</label>
                                    <input
                                        type="number"
                                        name="config.duration"
                                        value={formData.config.duration}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="1"
                                    />
                                    <span className="form-hint">Total test duration</span>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Ramp Up (seconds)</label>
                                    <input
                                        type="number"
                                        name="config.rampUp"
                                        value={formData.config.rampUp}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="0"
                                    />
                                    <span className="form-hint">Time to reach max VUs</span>
                                </div>
                            </div>
                        </div>

                        {/* Thresholds */}
                        <div className="card">
                            <div className="card-header">
                                <h3 className="card-title">Thresholds (Pass/Fail Criteria)</h3>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">P95 Response Time (ms)</label>
                                    <input
                                        type="number"
                                        name="config.thresholds.responseTime.p95"
                                        value={formData.config.thresholds.responseTime.p95}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="0"
                                    />
                                </div>

                                <div className="form-group">
                                    <label className="form-label">P99 Response Time (ms)</label>
                                    <input
                                        type="number"
                                        name="config.thresholds.responseTime.p99"
                                        value={formData.config.thresholds.responseTime.p99}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="0"
                                    />
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Max Error Rate</label>
                                    <input
                                        type="number"
                                        name="config.thresholds.errorRate"
                                        value={formData.config.thresholds.errorRate}
                                        onChange={handleChange}
                                        className="form-input"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                    />
                                    <span className="form-hint">0.1 = 10% max errors</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Form Actions */}
                    <div className="form-actions">
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => navigate('/tests')}
                        >
                            <FiX />
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading}
                        >
                            <FiSave />
                            Save as Draft
                        </button>
                        <button
                            type="button"
                            className="btn btn-success"
                            onClick={handleSaveAndRun}
                            disabled={loading}
                        >
                            <FiPlay />
                            Save & Run
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CreateTest;
