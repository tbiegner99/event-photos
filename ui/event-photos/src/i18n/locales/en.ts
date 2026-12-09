/** English is the source of truth: other locales must provide the same keys. */
export const en = {
    gallery: {
        title: 'Gallery',
        titleFor: 'Gallery For {{name}}',
        photoCount_one: '{{count}} photo',
        photoCount_other: '{{count}} photos',
        loadMore: 'Load More',
        allLoaded: 'All Photos Loaded'
    },
    actions: {
        upload: 'Upload',
        uploadFolder: 'Upload Folder',
        take: 'Take',
        cancelUpload: 'Cancel Upload',
        resume: 'Resume',
        discard: 'Discard'
    },
    upload: {
        progress: 'Uploading {{done}} of {{total}} ({{percent}}%)',
        waiting: ' – waiting for connection',
        reconnecting: ' – reconnecting',
        keepOpen: ' – keep this page open',
        unfinished_one: '{{count}} upload did not finish.',
        unfinished_other: '{{count}} uploads did not finish.',
        reselect: ' Resuming will ask you to choose those files again.',
        resumeFailed: 'Some uploads could not be resumed. Try again.',
        noMatch_one: '{{count}} chosen file did not match an unfinished upload.',
        noMatch_other: '{{count}} chosen files did not match an unfinished upload.'
    },
    filters: {
        byTag: 'Filter by Tag',
        byAuthor: 'Filter by Author',
        byFolder: 'Filter by Folder',
        title: 'Filter Photos',
        done: 'Done'
    },
    metadata: {
        title: 'Metadata',
        author: 'Author:',
        folder: 'Folder:',
        people: 'People:',
        tags: 'Tags:',
        anonymous: 'Anonymous',
        none: 'None'
    },
    viewer: {
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        previous: 'Previous',
        next: 'Next'
    },
    qr: { copyImage: 'Copy Image' }
};

export type Messages = typeof en;
