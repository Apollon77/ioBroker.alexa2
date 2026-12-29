/** A message answered by processMessage() */
export interface HelpCommand {
    command: string;
    /** true if the command has an effect on a device */
    write: boolean;
}

/**
 * The messages for agents and scripts. "getStatusInfoText", "getHealth" and "getStateUsages" are left out, they only serve the
 * configuration dialog and the system health of admin
 */
export const HELP_COMMANDS: HelpCommand[] = [
    { command: 'help', write: false },
    { command: 'getStatusInfo', write: false },
    { command: 'sendSequenceCommand', write: true },
];

/**
 * The answer of the message "help": the messages of the instance and the states that control the devices, written for
 * AI agents and script authors. Keep it in sync with processMessage() in main.ts.
 *
 * @param namespace namespace of the instance, e.g. "alexa2.0"
 */
export function getHelpText(namespace: string): string {
    return `ioBroker.alexa2: controls the Amazon Echo devices of an Amazon account through the Alexa cloud: speak, announce,
a text command to Alexa (as if spoken), push notifications, stop, "do not disturb", the media player, routines,
alarms, smart home devices. Most control is by writing states; the message sendSequenceCommand sends several
commands at once as one Alexa sequence.
Devices: ${namespace}.Echo-Devices.<serial> (the serial number of the Echo; its name is the name of that object; groups
for multiroom music are devices too). Echo-Devices.<serial>.online: the device is connected to the cloud.

Commands (sendTo ${namespace}):
- sendSequenceCommand {deviceSerialNumber, sequenceNodes, sequenceType?}: sends the commands as one Alexa sequence;
  answer {result, error}. error is null when Amazon accepted the sequence; every other value is a failure: a text
  ("No sequenceNodes given", "No deviceId given", "Alexa connection not initialized") or an error object, which can
  arrive as an empty object. deviceSerialNumber (required): serial number or name of a known Echo, also for the
  ...All commands. The commands go to it, unless a node names its own device. sequenceType: SerialNode (default, one after the other) or
  ParallelNode (at the same time). sequenceNodes: a list of {command, value?, device?} (device = serial number or
  name, default deviceSerialNumber; an unknown device is not reported, the node then runs on deviceSerialNumber) or
  {sequenceType, nodes: [...]}. command and its value:
  speak (text, at most 250 characters), announcement (text, with the chime), ssml ("<speak>...</speak>"),
  textCommand (a text as if spoken to Alexa, e.g. "turn on the kitchen light"; numbers as words), notification
  (text or {title, text}: a push message to the Alexa app), volume (0-100), wait (seconds), deviceStop,
  deviceStopAll (all devices), deviceDoNotDisturb, deviceDoNotDisturbAll (true / false as boolean, seconds up to
  43200 as number, or "HH:MM" = until then), sound (sound ID), skill (skill ID), curatedtts (goodbye, confirmations, goodmorning,
  compliments, birthday, goodnight, iamhome), weather, traffic, flashbriefing, goodmorning, funfact, joke, cleanup,
  singasong, tellstory, calendarToday, calendarTomorrow, calendarNext, fireTVTurnOn, fireTVTurnOff,
  fireTVPauseVideo, fireTVResumeVideo, fireTVNavigateHome (from weather on without value; the fireTV commands only for Fire TV devices). An unknown command or
  curatedtts value is skipped without an error. Unlike the states, the message sets no speak volume,
  does not split long texts and does not send speak or announcement to the members of a multiroom group: use the
  states of the group for that.
- getStatusInfo: the state of the login proxy {result: {proxyActive, proxyUrl, cookieTimestamp}}: for the settings,
  not for agents.

States (${namespace}.Echo-Devices.<serial>.*), written with ack false and the right type (buttons true, texts as string,
volumes as number):
- Commands.speak: Alexa says the text. "40;text" speaks with volume 40 and restores the volume afterwards; ";"
  separates blocks of at most 250 characters, so longer texts are possible.
- Commands.announcement: the same with the chime, only if announcements are allowed for the device and "do not
  disturb" is off. Commands.ssml: SSML, must start with "<speak>"; no volume prefix.
- Commands.speak-volume: the volume (0-100) of speak, announcement and the other spoken commands without a volume.
- Commands.textCommand: Alexa executes the text as if it was spoken to her (answers and actions as by voice).
- Commands.notification: a push message to the Alexa app of the account, text or "title;text" (the first ";" always
  ends the title).
- Commands.deviceStop (true): stops what the device does. Commands.doNotDisturb: true / false, seconds (at most
  43200) or "HH:MM".
- Commands.reboot (true): restarts the device, only on devices that support it and only on explicit request.
- Commands.weather, traffic, flashbriefing, goodmorning, joke, tellstory, singasong, calendarToday ... (true), sound
  (sound ID), skill (skill ID), curatedtts: as in sendSequenceCommand.
- Player.volume (0-100), Player.controlPlay, controlPause, controlNext, controlPrevious, controlStop (true),
  Player.TuneIn-Station (a station name or ID to play). Read only: Player.currentState (true = playing), currentTitle,
  currentArtist.
- Routines.<id> (true): runs that Alexa routine; common.name of the state object is the name of the routine.
${namespace}.Echo-Devices.CommandsAll.deviceStop (true) and CommandsAll.deviceDoNotDisturb: the same for all devices.
${namespace}.Contacts.<id>.textMessage: sends the text as a message to that person (shown on their Echo devices).
${namespace}.Contacts.<id>.#clearOwnMessages deletes the messages of the own account: do not use it.
Which states exist depends on the device: not every device can be controlled, has a volume or a music player.

How to talk to the user:
- Which Echo: the one the user names (by its name or room). If there are several and the user names none, ask
  which one; do not guess and do not send to all. A multiroom group speaks on all its members.
- Name devices by their name, not by serial number.
- Speak, announce and play sounds only on the user's request; at night (about 22:00 to 07:00) and loud (volume
  above about 50) only when the user asks for it explicitly.
- textCommand acts like a voice command (it can switch devices, order, call): only with the text the user wants.
- Messages to contacts (Contacts.*.textMessage) reach other people: only on the user's explicit request; name the
  recipient before sending.`;
}
