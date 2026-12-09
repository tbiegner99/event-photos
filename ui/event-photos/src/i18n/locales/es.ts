import { Messages } from './en';

export const es: Messages = {
    gallery: {
        title: 'Galería',
        titleFor: 'Galería de {{name}}',
        photoCount_one: '{{count}} foto',
        photoCount_other: '{{count}} fotos',
        loadMore: 'Cargar más',
        allLoaded: 'Todas las fotos cargadas'
    },
    actions: {
        upload: 'Subir',
        uploadFolder: 'Subir carpeta',
        take: 'Tomar',
        cancelUpload: 'Cancelar subida',
        resume: 'Reanudar',
        discard: 'Descartar'
    },
    upload: {
        progress: 'Subiendo {{done}} de {{total}} ({{percent}} %)',
        waiting: ' – esperando conexión',
        reconnecting: ' – reconectando',
        keepOpen: ' – mantén esta página abierta',
        unfinished_one: '{{count}} subida no terminó.',
        unfinished_other: '{{count}} subidas no terminaron.',
        reselect: ' Al reanudar, se te pedirá elegir esos archivos de nuevo.',
        resumeFailed: 'No se pudieron reanudar algunas subidas. Inténtalo de nuevo.',
        noMatch_one: '{{count}} archivo elegido no coincide con una subida sin terminar.',
        noMatch_other: '{{count}} archivos elegidos no coinciden con una subida sin terminar.'
    },
    filters: {
        byTag: 'Filtrar por etiqueta',
        byAuthor: 'Filtrar por autor',
        byFolder: 'Filtrar por carpeta',
        title: 'Filtrar fotos',
        done: 'Listo'
    },
    metadata: {
        title: 'Metadatos',
        author: 'Autor:',
        folder: 'Carpeta:',
        people: 'Personas:',
        tags: 'Etiquetas:',
        anonymous: 'Anónimo',
        none: 'Ninguna'
    },
    viewer: {
        zoomIn: 'Acercar',
        zoomOut: 'Alejar',
        previous: 'Anterior',
        next: 'Siguiente'
    },
    qr: { copyImage: 'Copiar imagen' }
};
