export class SetupIncompleteError extends Error {
  constructor(message = "DingTalk wrapper setup is incomplete") {
    super(message);
    this.name = "SetupIncompleteError";
  }
}
