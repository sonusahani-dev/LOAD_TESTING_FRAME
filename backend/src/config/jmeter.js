/**
 * JMeter Configuration
 * Default settings and options for JMeter load tests
 */

const jmeterConfig = {
    // JMeter installation path
    jmeterHome: process.env.JMETER_HOME || 'C:/apache-jmeter',

    // JMeter binary path
    binaryPath: process.env.JMETER_BINARY_PATH || 'C:/apache-jmeter/bin/jmeter.bat',

    // Directory to store JMeter test plans (.jmx files)
    testPlansPath: process.env.JMETER_PLANS_PATH || './jmeter-plans',

    // Directory for JMeter results
    resultsPath: process.env.JMETER_RESULTS_PATH || './jmeter-results',

    // Directory for JMeter logs
    logsPath: process.env.JMETER_LOGS_PATH || './jmeter-logs',

    // Default JVM arguments
    jvmArgs: [
        '-Xms1g',
        '-Xmx2g',
        '-XX:MaxMetaspaceSize=256m',
    ],

    // Default test properties
    defaultProperties: {
        'jmeter.save.saveservice.output_format': 'csv',
        'jmeter.save.saveservice.response_data': 'true',
        'jmeter.save.saveservice.samplerData': 'true',
        'jmeter.save.saveservice.requestHeaders': 'true',
        'jmeter.save.saveservice.responseHeaders': 'true',
        'jmeter.save.saveservice.assertion_results_failure_message': 'true',
    },

    // Prometheus listener plugin configuration
    prometheusListener: {
        enabled: true,
        port: 9270,
        host: '0.0.0.0',
    },

    // Default thread group configurations
    threadGroups: {
        smoke: {
            numThreads: 1,
            rampUp: 1,
            loopCount: 10,
            duration: 60,
        },
        load: {
            numThreads: 100,
            rampUp: 300,
            loopCount: -1,
            duration: 1200,
        },
        stress: {
            numThreads: 200,
            rampUp: 120,
            loopCount: -1,
            duration: 1800,
        },
        spike: {
            numThreads: 1000,
            rampUp: 10,
            loopCount: -1,
            duration: 600,
        },
        soak: {
            numThreads: 100,
            rampUp: 600,
            loopCount: -1,
            duration: 14400, // 4 hours
        },
    },

    // Plugins required for full functionality
    requiredPlugins: [
        'jpgc-prometheus',
        'jpgc-graphs-basic',
        'jpgc-graphs-additional',
        'jpgc-cmd',
        'jpgc-casutg',
    ],
};

module.exports = jmeterConfig;
