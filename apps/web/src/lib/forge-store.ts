import { create } from 'zustand';
import { VFSFile, ForgeProject } from './forge-vfs';

export type PanelLayout = 'builder' | 'code' | 'preview' | 'chat' | 'canvas' | 'git';

interface ForgeState {
    // Project state
    activeProject: ForgeProject | null;
    files: Record<string, VFSFile>;
    fileTree: string[];
    setActiveProject: (p: ForgeProject | null) => void;
    setFiles: (files: Record<string, VFSFile>) => void;
    updateFile: (path: string, content: string) => void;

    // Editor state
    openFiles: string[];
    activeFile: string | null;
    openFileTab: (path: string) => void;
    closeFileTab: (path: string) => void;
    setActiveFile: (path: string | null) => void;

    // UI state
    layout: PanelLayout;
    setLayout: (layout: PanelLayout) => void;
    chatOpen: boolean;
    toggleChat: () => void;
    terminalOpen: boolean;
    toggleTerminal: () => void;

    // AI state
    isGenerating: boolean;
    generationStatus: string;
    generationProgress: { current: number, total: number };
    setGenerationState: (isGenerating: boolean, status?: string) => void;
    setGenerationProgress: (current: number, total: number) => void;

    // Canvas state
    selectedElementId: string | null;
    setSelectedElementId: (id: string | null) => void;
}

export const useForgeStore = create<ForgeState>((set, get) => ({
    activeProject: null,
    files: {},
    fileTree: [],
    setActiveProject: (p) => set({ activeProject: p }),
    setFiles: (files) => set({ files, fileTree: Object.keys(files).sort() }),
    updateFile: (path, content) => {
        const { files } = get();
        if (!files[path]) return;
        const newFiles = { ...files, [path]: { ...files[path], content, lastModified: Date.now() } };
        set({ files: newFiles });
    },

    openFiles: [],
    activeFile: null,
    openFileTab: (path) => {
        const { openFiles } = get();
        if (!openFiles.includes(path)) {
            set({ openFiles: [...openFiles, path], activeFile: path });
        } else {
            set({ activeFile: path });
        }
    },
    closeFileTab: (path) => {
        const { openFiles, activeFile } = get();
        const newOpen = openFiles.filter(p => p !== path);
        let nextActive = activeFile;
        if (activeFile === path) {
            nextActive = newOpen.length > 0 ? newOpen[newOpen.length - 1] : null;
        }
        set({ openFiles: newOpen, activeFile: nextActive });
    },
    setActiveFile: (path) => set({ activeFile: path }),

    layout: 'builder',
    setLayout: (layout) => set({ layout }),
    chatOpen: true,
    toggleChat: () => set(state => ({ chatOpen: !state.chatOpen })),
    terminalOpen: false,
    toggleTerminal: () => set(state => ({ terminalOpen: !state.terminalOpen })),

    isGenerating: false,
    generationStatus: '',
    generationProgress: { current: 0, total: 0 },
    setGenerationState: (isGenerating, status = '') => set({ isGenerating, generationStatus: status }),
    setGenerationProgress: (current, total) => set({ generationProgress: { current, total } }),

    selectedElementId: null,
    setSelectedElementId: (id) => set({ selectedElementId: id }),
}));
