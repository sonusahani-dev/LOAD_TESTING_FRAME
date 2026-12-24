import { Outlet, NavLink } from 'react-router-dom';
import {
    FiActivity,
    FiPlayCircle,
    FiFileText,
    FiSettings,
    FiGithub,
    FiExternalLink
} from 'react-icons/fi';
import './Layout.css';

function Layout() {
    return (
        <div className="layout">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="logo">
                        <div className="logo-icon">
                            <FiActivity size={24} />
                        </div>
                        <div className="logo-text">
                            <span className="logo-title">Load Testing</span>
                            <span className="logo-subtitle">Framework</span>
                        </div>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
                        <FiActivity className="nav-icon" />
                        <span>Dashboard</span>
                    </NavLink>
                    <NavLink to="/tests" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                        <FiPlayCircle className="nav-icon" />
                        <span>Tests</span>
                    </NavLink>
                    <NavLink to="/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                        <FiFileText className="nav-icon" />
                        <span>Reports</span>
                    </NavLink>
                    <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                        <FiSettings className="nav-icon" />
                        <span>Settings</span>
                    </NavLink>
                </nav>

                <div className="sidebar-footer">
                    <div className="external-links">
                        <a href="http://localhost:9090" target="_blank" rel="noopener noreferrer" className="external-link">
                            <span>Prometheus</span>
                            <FiExternalLink size={14} />
                        </a>
                        <a href="http://localhost:3001" target="_blank" rel="noopener noreferrer" className="external-link">
                            <span>Grafana</span>
                            <FiExternalLink size={14} />
                        </a>
                    </div>
                    <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="github-link">
                        <FiGithub size={18} />
                        <span>Star on GitHub</span>
                    </a>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}

export default Layout;
