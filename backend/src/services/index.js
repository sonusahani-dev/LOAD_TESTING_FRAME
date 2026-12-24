const k6Service = require('./k6Service');
const jmeterService = require('./jmeterService');
const prometheusService = require('./prometheusService');
const grafanaService = require('./grafanaService');

module.exports = {
    k6Service,
    jmeterService,
    prometheusService,
    grafanaService,
};
