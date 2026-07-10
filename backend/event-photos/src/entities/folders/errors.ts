export class DuplicateFolderNameError extends Error {
  constructor(name: string) {
    super(`A folder named "${name}" already exists for this event.`);
    this.name = 'DuplicateFolderNameError';
  }
}

export class FoldersNotEnabledError extends Error {
  constructor() {
    super('Folders are not enabled for this event.');
    this.name = 'FoldersNotEnabledError';
  }
}

export class AnonymousFolderCreationNotAllowedError extends Error {
  constructor() {
    super('Creating new folders is not allowed for this event.');
    this.name = 'AnonymousFolderCreationNotAllowedError';
  }
}
