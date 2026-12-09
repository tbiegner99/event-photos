import React from 'react';
import { useParams } from 'react-router-dom';
import { LoadedItem } from '../../../../utils/LoadedItem';
import { EventData } from '../../../../models/Event';
import { Services } from '../../../../dependencies';
import { EventPage } from './EventPage';

import { UploadNetworkState } from '../../../../uploads/resumableUpload';
import { Photo } from '../../../../models/Photo';

export const EventPageController = () => {
    const { eventId = '' } = useParams();
    const [event, setEvent] = React.useState<LoadedItem<EventData>>(LoadedItem.unloaded());
    const loadEvent = async () => {
        setEvent(LoadedItem.loading());
        const event = await Services.events.getEventById(eventId || '');
        document.title = event.name;
        setEvent(LoadedItem.loaded(event));
    };

    React.useEffect(() => {
        loadEvent();
    }, []);

    const onUpload = async (
        photo: Photo,
        onProgress?: (loaded: number, total: number) => void,
        signal?: AbortSignal,
        onNetworkState?: (state: UploadNetworkState) => void
    ) => {
        await Services.events.uploadPhoto(photo, onProgress, signal, onNetworkState);
    };

    return <EventPage eventId={eventId} event={event} onUpload={onUpload} />;
};
