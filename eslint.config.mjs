import config from '@iobroker/eslint-config';

export default [
    ...config,
    {
        ignores: ['.dev-server/', 'admin/', 'build/', 'test/', '*.config.mjs', '**/adapter-config.d.ts'],
    },
    {
        rules: {
            'jsdoc/require-jsdoc': 'off',
            'jsdoc/require-param': 'off',
        },
    },
];
