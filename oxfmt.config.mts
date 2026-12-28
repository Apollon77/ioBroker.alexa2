import config from '@iobroker/ox-config/oxfmt.config.mjs';

export default {
    ...config,
    ignorePatterns: [...config.ignorePatterns, '.dev-server/', 'admin/', 'build/', 'test/'],
};
