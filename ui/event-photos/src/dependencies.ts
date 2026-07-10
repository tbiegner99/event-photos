import { EventsDatasource } from './datasources/events/EventsDatasource';
import { PhotosDatasource } from './datasources/photos/PhotosDatasource';
import { FoldersDatasource } from './datasources/folders/FoldersDatasource';
import { EventsService } from './services/EventsService';

export const Datasources = {
    events: new EventsDatasource(),
    photos: new PhotosDatasource(),
    folders: new FoldersDatasource()
};

export const Services = {
    events: new EventsService(Datasources.events, Datasources.photos, Datasources.folders)
};
