export interface Folder {
    folderId: string;
    eventId: string;
    name: string;
    createdDate: string;
    lastModified: string;
    photoCount: number;
}

export type FolderSortField = 'name' | 'createdDate';
export type SortDirection = 'asc' | 'desc';

export interface FolderQueryOptions {
    name?: string;
    sortField?: FolderSortField;
    sortDirection?: SortDirection;
}
