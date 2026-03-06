import { openDB, IDBPDatabase } from 'idb';

export interface VFSFile {
    path: string;
    content: string;
    language: string;
    lastModified: number;
    isGenerated: boolean;
    dirty?: boolean;
}

export interface VFSSnapshot {
    id: string;
    timestamp: number;
    message: string;
    files: Record<string, VFSFile>;
}

export interface ForgeProject {
    id: string;
    name: string;
    framework: string;
    createdAt: number;
    updatedAt: number;
}

const DB_NAME = 'forge_studio_db';
const DB_VERSION = 1;

class ForgeVFS {
    private dbPromise: Promise<IDBPDatabase>;

    constructor() {
        this.dbPromise = typeof window !== 'undefined' ? openDB(DB_NAME, DB_VERSION, {
            upgrade(db) {
                // Store for project metadata
                if (!db.objectStoreNames.contains('projects')) {
                    db.createObjectStore('projects', { keyPath: 'id' });
                }
                // Store for files (compound key: projectId + path)
                if (!db.objectStoreNames.contains('files')) {
                    const fileStore = db.createObjectStore('files', { keyPath: ['projectId', 'path'] });
                    fileStore.createIndex('by-project', 'projectId');
                }
                // Store for history snapshots
                if (!db.objectStoreNames.contains('history')) {
                    const historyStore = db.createObjectStore('history', { keyPath: 'id' });
                    historyStore.createIndex('by-project', 'projectId');
                }
            },
        }) : Promise.resolve(null as any);
    }

    // ─── Projects ────────────────────────────────────────────────────────────

    async getProjects(): Promise<ForgeProject[]> {
        const db = await this.dbPromise;
        if (!db) return [];
        return db.getAll('projects');
    }

    async getProject(id: string): Promise<ForgeProject | null> {
        const db = await this.dbPromise;
        if (!db) return null;
        return (await db.get('projects', id)) || null;
    }

    async saveProject(project: ForgeProject): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        await db.put('projects', project);
    }

    async deleteProject(id: string): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        const tx = db.transaction(['projects', 'files', 'history'], 'readwrite');

        await tx.objectStore('projects').delete(id);

        // Delete all files for project
        const fileStore = tx.objectStore('files');
        const index = fileStore.index('by-project');
        let cursor = await index.openCursor(IDBKeyRange.only(id));
        while (cursor) {
            await cursor.delete();
            cursor = await cursor.continue();
        }

        // Delete all history
        const historyStore = tx.objectStore('history');
        const hIndex = historyStore.index('by-project');
        let hCursor = await hIndex.openCursor(IDBKeyRange.only(id));
        while (hCursor) {
            await hCursor.delete();
            hCursor = await hCursor.continue();
        }

        await tx.done;
    }

    // ─── Files ───────────────────────────────────────────────────────────────

    async getFiles(projectId: string): Promise<Record<string, VFSFile>> {
        const db = await this.dbPromise;
        if (!db) return {};
        const files = await db.getAllFromIndex('files', 'by-project', projectId);
        const map: Record<string, VFSFile> = {};
        files.forEach((f: any) => {
            map[f.path] = { path: f.path, content: f.content, language: f.language, lastModified: f.lastModified, isGenerated: f.isGenerated };
        });
        return map;
    }

    async writeFile(projectId: string, file: VFSFile): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        await db.put('files', { projectId, ...file });

        // Update project timestamp
        const project = await this.getProject(projectId);
        if (project) {
            project.updatedAt = Date.now();
            await db.put('projects', project);
        }
    }

    async writeFiles(projectId: string, files: Record<string, VFSFile>): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        const tx = db.transaction(['files', 'projects'], 'readwrite');
        const fileStore = tx.objectStore('files');
        for (const path in files) {
            await fileStore.put({ projectId, ...files[path] });
        }

        const projectStore = tx.objectStore('projects');
        const project = await projectStore.get(projectId);
        if (project) {
            project.updatedAt = Date.now();
            await projectStore.put(project);
        }

        await tx.done;
    }

    async deleteFile(projectId: string, path: string): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        await db.delete('files', [projectId, path]);
    }

    async renameFile(projectId: string, oldPath: string, newPath: string): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        const tx = db.transaction('files', 'readwrite');
        const store = tx.objectStore('files');
        const file = await store.get([projectId, oldPath]);
        if (file) {
            await store.delete([projectId, oldPath]);
            file.path = newPath;
            file.lastModified = Date.now();
            await store.put(file);
        }
        await tx.done;
    }

    // ─── History / Snapshots ─────────────────────────────────────────────────

    async getHistory(projectId: string): Promise<VFSSnapshot[]> {
        const db = await this.dbPromise;
        if (!db) return [];
        const history = await db.getAllFromIndex('history', 'by-project', projectId);
        return history.sort((a, b) => b.timestamp - a.timestamp); // newest first
    }

    async createSnapshot(projectId: string, message: string): Promise<void> {
        const db = await this.dbPromise;
        if (!db) return;
        const files = await this.getFiles(projectId);
        const snapshot: VFSSnapshot & { projectId: string } = {
            id: Date.now().toString(),
            projectId,
            timestamp: Date.now(),
            message,
            files: JSON.parse(JSON.stringify(files)) // deep clone
        };
        await db.put('history', snapshot);
    }

    async restoreSnapshot(projectId: string, snapshotId: string): Promise<boolean> {
        const db = await this.dbPromise;
        if (!db) return false;

        const snapshot = await db.get('history', snapshotId);
        if (!snapshot) return false;

        const tx = db.transaction(['files', 'projects'], 'readwrite');
        const fileStore = tx.objectStore('files');

        // 1. Delete current files
        const index = fileStore.index('by-project');
        let cursor = await index.openCursor(IDBKeyRange.only(projectId));
        while (cursor) {
            await cursor.delete();
            cursor = await cursor.continue();
        }

        // 2. Insert snapshot files
        for (const path in snapshot.files) {
            await fileStore.put({ projectId, ...snapshot.files[path] });
        }

        // 3. Update project
        const projectStore = tx.objectStore('projects');
        const project = await projectStore.get(projectId);
        if (project) {
            project.updatedAt = Date.now();
            await projectStore.put(project);
        }

        await tx.done;
        return true;
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    detectLanguage(path: string): string {
        const ext = path.split('.').pop()?.toLowerCase() || '';
        switch (ext) {
            case 'ts': case 'tsx': return 'typescript';
            case 'js': case 'jsx': return 'javascript';
            case 'css': return 'css';
            case 'html': return 'html';
            case 'json': return 'json';
            case 'md': return 'markdown';
            default: return 'plaintext';
        }
    }
}

export const vfs = new ForgeVFS();
