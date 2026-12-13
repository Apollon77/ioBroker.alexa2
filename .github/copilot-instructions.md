# ioBroker.alexa2 Adapter

The description of the project (architecture, layout, conventions, commands, release flow) is in [CLAUDE.md](../CLAUDE.md). Read it first.

## Validation after changes

Run these commands from the repository root:

1. `npm install`
2. `npm run check` and `npm run lint`
3. `npm run build`
4. `npm test`: runs the unit tests and validates the package files. Needs internet access.
5. `npm run test:integration`: starts the compiled adapter in a real js-controller. Takes 1-2 minutes, use a timeout of at least 300 seconds.

- The integration test runs the code in `build/`, so build first.
- The adapter cannot run standalone, it needs ioBroker.
- The tests do not log in to Amazon. They check that the adapter starts and answers `getStatusInfo`.
