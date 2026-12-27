import config from '@iobroker/ox-config';

export default {
    ...config,
    ignorePatterns: ['.dev-server/', 'admin/', 'build/', 'test/', '*.config.mts', '**/adapter-config.d.ts'],
    rules: {
        'jsdoc/require-param': 'off',
    },
};
