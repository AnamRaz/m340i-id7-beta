'use strict';
const fs = require('fs');
const path = require('path');
const OnlineApp = require('oap-sdk/src/core/OnlineApp.js');
const file = path.join(__dirname, '..', '..', 'data', 'settings.json');
const entry = 'f606460e-8422-5e90-9eba-86942c3e792d';

function readChoice() {
    try {
        const value = JSON.parse(fs.readFileSync(file, 'utf8')).face;
        return value === 'M8' || value === 'Off' ? value : 'Invalid setting';
    } catch (error) {
        return error.code === 'ENOENT' ? 'No saved choice' : 'Read failed';
    }
}

async function start() {
    const atStart = readChoice();
    const app = new OnlineApp();
    const active = () => Promise.resolve(app.registerActive()).catch(console.error);
    app.on('appStatusProxyReady', active);
    app.on('shutdown', () => process.exit(0));
    await app.start();
    await active();
    const ui = app.rhmiApplication;
    if (!ui) return app.initialized();
    const label = (name, value) => ui.getByName(name).setValue(0, 'Text', value, 'Text');
    function save(face) {
        let message;
        try {
            fs.writeFileSync(file + '.tmp', JSON.stringify({face: face}), 'utf8');
            fs.renameSync(file + '.tmp', file);
            message = 'Saved choice: ' + readChoice();
        } catch (error) {
            message = 'Save failed. Stored: ' + readChoice();
        }
        return label('SAVED', message);
    }
    ['M8', 'OFF'].forEach(name => {
        ui.getByName(name).on('action', () => save(name === 'M8' ? 'M8' : 'Off').catch(console.error));
    });
    await label('AT_START', 'At app start: ' + atStart);
    await label('SAVED', 'Saved choice: ' + readChoice());
    await ui.mapEntryState(entry, ui.getByName('SETTINGS'));
    app.on('entryPointExecute', uuid => {
        if (uuid === entry) ui.openEntryState(entry).catch(console.error);
    });
    await app.initialized();
    if (app.getLastExecutedEntryPointUuid && app.getLastExecutedEntryPointUuid() === entry)
        await ui.openEntryState(entry);
}
start().catch(console.error);
