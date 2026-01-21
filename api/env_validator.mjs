/**
 * Environment Variable Validator
 * Validates all required environment variables on application startup
 * Fails fast if critical configuration is missing
 */

export function validateEnvironment() {
    const errors = [];
    const warnings = [];

    // Required variables (application will not start without these)
    const required = [
        'DB_USER',
        'DB_PASSWORD',
        'DB_HOST',
        'DB_NAME',
        'JWT_SECRET'
    ];

    // Check required variables
    required.forEach(varName => {
        if (!process.env[varName]) {
            errors.push(`Missing required environment variable: ${varName}`);
        }
    });

    // Validate JWT_SECRET strength
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
        errors.push('JWT_SECRET must be at least 32 characters long for security');
    }

    // Optional but recommended variables
    const recommended = [
        'NODE_ENV',
        'PORT',
        'CORS_ORIGIN'
    ];

    recommended.forEach(varName => {
        if (!process.env[varName]) {
            warnings.push(`Recommended environment variable not set: ${varName} (using default)`);
        }
    });

    // Check for suspicious values (common mistakes)
    const suspiciousPatterns = [
        { key: 'DB_PASSWORD', patterns: ['password', 'changeme', 'your_password', 'example'], message: 'DB_PASSWORD looks like a placeholder' },
        { key: 'JWT_SECRET', patterns: ['secret', 'changeme', 'your_secret', 'REPLACE'], message: 'JWT_SECRET looks like a placeholder' }
    ];

    suspiciousPatterns.forEach(({ key, patterns, message }) => {
        const value = process.env[key];
        if (value) {
            const lower = value.toLowerCase();
            if (patterns.some(p => lower.includes(p))) {
                warnings.push(`${key}: ${message}. Please use a secure random value.`);
            }
        }
    });

    // Print validation results
    if (errors.length > 0) {
        console.error('\n❌ ENVIRONMENT VALIDATION FAILED:\n');
        errors.forEach(err => console.error(`   - ${err}`));
        console.error('\n💡 TIP: Copy api/.env.example to api/.env and fill in the required values\n');
        throw new Error('Environment validation failed. See errors above.');
    }

    if (warnings.length > 0) {
        console.warn('\n⚠️  ENVIRONMENT WARNINGS:\n');
        warnings.forEach(warn => console.warn(`   - ${warn}`));
        console.warn('');
    }

    console.log('✅ Environment validation passed\n');

    // Return configuration summary (without sensitive values)
    return {
        port: process.env.PORT || 4000,
        nodeEnv: process.env.NODE_ENV || 'development',
        database: {
            host: process.env.DB_HOST,
            name: process.env.DB_NAME,
            user: process.env.DB_USER
        },
        features: {
            sqlDatasets: process.env.ENABLE_SQL_DATASETS !== 'false',
            scheduledReports: process.env.ENABLE_SCHEDULED_REPORTS !== 'false',
            exportPdf: process.env.ENABLE_EXPORT_PDF !== 'false'
        }
    };
}

/**
 * Print configuration summary (useful for debugging)
 */
export function printConfigSummary(config) {
    console.log('📋 Configuration Summary:');
    console.log(`   - Environment: ${config.nodeEnv}`);
    console.log(`   - Port: ${config.port}`);
    console.log(`   - Database: ${config.database.name}@${config.database.host}`);
    console.log(`   - SQL Datasets: ${config.features.sqlDatasets ? 'Enabled' : 'Disabled'}`);
    console.log(`   - Scheduled Reports: ${config.features.scheduledReports ? 'Enabled' : 'Disabled'}`);
    console.log(`   - PDF Export: ${config.features.exportPdf ? 'Enabled' : 'Disabled'}`);
    console.log('');
}
