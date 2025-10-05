import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Heart, Music, ListMusic, Upload, Volume2, Maximize, Loader2 } from 'lucide-react';

// --- 配置常量 ---
const M3_PRIMARY_COLOR = 'indigo'; // 模拟M3的主题色
const LIBRARY_COLLECTION = "user-music-library";

// 这是一个模拟函数，用于从文件名创建歌曲对象和模拟元数据
const createSongObject = (file, index) => {
    const fileName = file.name.replace(/\.(mp3|flac|wav|ogg)$/i, '');
    const [artist, title] = fileName.includes(' - ') ? fileName.split(' - ') : ['未知艺术家', fileName];
    
    // 模拟歌词（因为无法在浏览器JS中可靠地读取内嵌歌词）
    const mockLyrics = `
        [00:01.00]这只是模拟歌词...
        [00:05.00]您选择的文件是：${file.name}
        [00:10.00]当前播放器框架已就绪。
        [00:15.00]播放列表、收藏、循环和随机功能已集成。
    `;

    return {
        id: crypto.randomUUID(),
        file: file, // 实际的File对象
        title: (title || fileName).trim(),
        artist: (artist || '未知艺术家').trim(),
        duration: '0:00', // 稍后更新
        albumArtUrl: `https://placehold.co/100x100/${Math.floor(Math.random()*16777215).toString(16)}/FFFFFF?text=${title[0]}`, // 模拟专辑封面
        isFavorite: false,
        lyrics: mockLyrics,
        isPlaying: false,
    };
};

// --- M3 样式组件 ---

const M3Button = ({ Icon, onClick, active = false, label, large = false }) => (
    <button
        onClick={onClick}
        title={label}
        className={`
            p-2.5 rounded-full transition-all duration-150 ease-in-out
            ${active 
                ? 'bg-indigo-600 text-white shadow-lg scale-105' 
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-zinc-800 dark:text-indigo-400 dark:hover:bg-zinc-700'
            }
            ${large ? 'w-14 h-14' : 'w-10 h-10'}
            flex items-center justify-center
        `}
    >
        <Icon size={large ? 28 : 20} fill={active ? 'white' : 'currentColor'} />
    </button>
);

const M3Card = ({ children, className = '' }) => (
    <div className={`
        bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm 
        rounded-2xl shadow-xl p-4 transition-all duration-300
        ${className}
    `}>
        {children}
    </div>
);

// --- 主应用组件 ---

const App = () => {
    const [library, setLibrary] = useState([]);
    const [currentSong, setCurrentSong] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isShuffle, setIsShuffle] = useState(false);
    const [isRepeat, setIsRepeat] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [view, setView] = useState('library'); // 'library', 'playlists', 'favorites'
    const [loading, setLoading] = useState(false);

    const audioRef = useRef(null);
    const fileInputRef = useRef(null);

    // --- 音频事件处理 ---

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const setAudioData = () => {
            setDuration(audio.duration);
            if (currentSong) {
                // Update the duration in the library state for display
                setLibrary(prev => prev.map(s => 
                    s.id === currentSong.id ? { ...s, duration: formatTime(audio.duration) } : s
                ));
            }
        };
        const updateTime = () => setCurrentTime(audio.currentTime);
        const handleEnded = () => playNext(true);

        audio.addEventListener('loadedmetadata', setAudioData);
        audio.addEventListener('timeupdate', updateTime);
        audio.addEventListener('ended', handleEnded);

        // Cleanup
        return () => {
            audio.removeEventListener('loadedmetadata', setAudioData);
            audio.removeEventListener('timeupdate', updateTime);
            audio.removeEventListener('ended', handleEnded);
        };
    }, [currentSong, isShuffle, isRepeat]);

    // --- 播放控制逻辑 ---

    const togglePlayPause = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            audio.pause();
        } else {
            audio.play().catch(error => {
                console.error("Playback failed (user gesture required):", error);
                // 提示用户需要交互才能播放
                alert("播放需要用户交互（点击播放按钮）");
            });
        }
        setIsPlaying(!isPlaying);
    };

    const playSong = (song) => {
        if (!song) return;
        
        const audio = audioRef.current;
        if (currentSong?.id !== song.id) {
            // Load the new song
            const url = URL.createObjectURL(song.file);
            audio.src = url;
            setCurrentSong(song);
            
            // Cleanup previous object URL to free memory
            if (currentSong && audio.src) {
                URL.revokeObjectURL(audio.src);
            }
        }
        
        audio.load();
        audio.play().then(() => setIsPlaying(true)).catch(e => console.error("Play error:", e));
    };

    const findNextIndex = () => {
        const currentIndex = library.findIndex(s => s.id === currentSong.id);
        const maxIndex = library.length - 1;

        if (library.length === 0) return -1;

        if (isShuffle) {
            let nextIndex;
            do {
                nextIndex = Math.floor(Math.random() * library.length);
            } while (library.length > 1 && nextIndex === currentIndex); // Ensure different song if more than one
            return nextIndex;
        }

        if (currentIndex < maxIndex) {
            return currentIndex + 1;
        } else {
            // End of list
            return isRepeat ? 0 : -1;
        }
    };

    const playNext = (auto = false) => {
        const nextIndex = findNextIndex();

        if (nextIndex >= 0) {
            playSong(library[nextIndex]);
        } else if (auto && isRepeat) {
             // If auto-advance and not shuffling, loop to the first song
             playSong(library[0]);
        } else {
            // Stop playback if no next song
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
            setIsPlaying(false);
        }
    };

    const playPrevious = () => {
        const currentIndex = library.findIndex(s => s.id === currentSong.id);
        if (currentIndex > 0) {
            playSong(library[currentIndex - 1]);
        } else if (isRepeat && library.length > 0) {
             // Loop to the last song
             playSong(library[library.length - 1]);
        }
    };

    // --- 文件处理 ---

    const handleFileUpload = async (event) => {
        const files = Array.from(event.target.files);
        if (files.length === 0) return;

        setLoading(true);
        const newSongs = files.map(createSongObject);
        
        // 模拟加载和处理时间
        await new Promise(resolve => setTimeout(resolve, 500)); 
        
        setLibrary(prev => [...prev, ...newSongs]);
        setLoading(false);

        if (!currentSong && newSongs.length > 0) {
            setCurrentSong(newSongs[0]);
        }
    };

    const handleFilePickerClick = () => {
        fileInputRef.current.click();
    };
    
    // --- 辅助功能 ---

    const toggleFavorite = (songId) => {
        setLibrary(prev => prev.map(s => 
            s.id === songId ? { ...s, isFavorite: !s.isFavorite } : s
        ));
        if (currentSong && currentSong.id === songId) {
            setCurrentSong(prev => ({ ...prev, isFavorite: !prev.isFavorite }));
        }
        // In a real app, this would update Firestore
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    // --- UI 渲染部分 ---

    const renderMainContent = () => {
        const currentLibrary = view === 'favorites' 
            ? library.filter(s => s.isFavorite) 
            : library;

        return (
            <div className="flex-1 p-4 overflow-y-auto">
                <h2 className="text-3xl font-bold text-indigo-700 dark:text-indigo-300 mb-6">
                    {view === 'library' && '音乐库'}
                    {view === 'playlists' && '播放列表 (仅模拟)'}
                    {view === 'favorites' && '收藏歌曲'}
                </h2>
                
                {library.length === 0 && !loading && (
                    <M3Card className="p-8 text-center text-zinc-500">
                        <Music className="w-12 h-12 mx-auto mb-4 text-indigo-400" />
                        <p className="text-lg">您的音乐库是空的。</p>
                        <p className="text-sm mt-2">点击上传按钮加载您本地的 mp3/flac 文件。</p>
                    </M3Card>
                )}

                {loading && (
                    <div className="flex justify-center items-center py-10">
                        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mr-3" />
                        <span className="text-zinc-600 dark:text-zinc-400">正在加载文件...</span>
                    </div>
                )}

                <div className="space-y-2">
                    {currentLibrary.map(song => (
                        <M3Card 
                            key={song.id} 
                            className={`
                                flex items-center p-3 cursor-pointer hover:bg-indigo-50 dark:hover:bg-zinc-800
                                ${currentSong?.id === song.id ? 'bg-indigo-100 dark:bg-indigo-900/50 shadow-lg ring-2 ring-indigo-500' : 'bg-white dark:bg-zinc-900'}
                            `}
                            onClick={() => playSong(song)}
                        >
                            <img 
                                src={song.albumArtUrl} 
                                alt="Album Art" 
                                className="w-12 h-12 rounded-lg object-cover mr-4"
                                onError={(e) => e.currentTarget.src = `https://placehold.co/100x100/A0A0A0/FFFFFF?text=${song.title[0]}`}
                            />
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold truncate text-indigo-800 dark:text-indigo-200">
                                    {song.title}
                                </p>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate">
                                    {song.artist}
                                </p>
                            </div>
                            <button
                                onClick={(e) => { e.stopPropagation(); toggleFavorite(song.id); }}
                                className="p-2 ml-4 rounded-full hover:bg-indigo-200 dark:hover:bg-zinc-700 transition"
                                title={song.isFavorite ? '取消收藏' : '收藏'}
                            >
                                <Heart 
                                    className="w-5 h-5 transition-all" 
                                    fill={song.isFavorite ? 'red' : 'none'} 
                                    color={song.isFavorite ? 'red' : 'currentColor'} 
                                />
                            </button>
                            <span className="text-sm text-zinc-400 dark:text-zinc-500 ml-4">
                                {song.duration}
                            </span>
                        </M3Card>
                    ))}
                </div>
            </div>
        );
    };

    // 歌词面板
    const LyricsPanel = () => {
        if (!currentSong) return null;

        const lines = currentSong.lyrics.trim().split('\n').map(line => line.trim());
        const activeLineIndex = lines.findIndex(line => {
            if (!line.startsWith('[')) return false;
            // 模拟简单的LRC时间匹配
            const match = line.match(/\[(\d+):(\d+)\.\d+\]/);
            if (!match) return false;
            const [_, min, sec] = match.map(Number);
            return min * 60 + sec > currentTime;
        }) - 1; // 激活的是时间小于当前时间的最后一行

        return (
            <div className="h-full overflow-y-auto p-4 md:p-6 space-y-4">
                <h3 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 border-b pb-2 mb-4">
                    实时歌词 (LRC 模拟)
                </h3>
                <div className="text-center h-full">
                    {lines.map((line, index) => {
                        const isCurrent = index === activeLineIndex;
                        const text = line.replace(/\[.*\]/, '').trim();
                        if (!text) return null; // 隐藏时间标签

                        return (
                            <p 
                                key={index} 
                                className={`
                                    py-1 transition-all duration-500 
                                    ${isCurrent 
                                        ? 'text-lg font-bold text-indigo-600 dark:text-indigo-400 scale-105' 
                                        : 'text-zinc-600 dark:text-zinc-400'
                                    }
                                `}
                                style={isCurrent ? { scrollMarginTop: '50%' } : {}}
                            >
                                {text}
                            </p>
                        );
                    })}
                </div>
            </div>
        );
    };


    return (
        <div className="min-h-screen bg-gray-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans p-4 md:p-6 flex flex-col">
            <style>
                {/* 引入Inter字体 (Material Design 3 推荐字体) */}
                {`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap');`}
                {`body { font-family: 'Inter', sans-serif; }`}
            </style>
            
            <audio ref={audioRef} />

            <div className="flex flex-1 overflow-hidden space-x-4">
                
                {/* --- 侧边栏/导航 (M3 Navigation Rail 模拟) --- */}
                <M3Card className="w-20 md:w-64 flex flex-col items-center p-2 md:p-4 shrink-0 space-y-4">
                    <h1 className="text-xl font-black text-indigo-700 dark:text-indigo-300 hidden md:block mt-2">
                        M3 Player
                    </h1>
                    <div className="space-y-2 w-full mt-4">
                        {[
                            { id: 'library', label: '音乐库', Icon: Music },
                            { id: 'favorites', label: '收藏', Icon: Heart },
                            { id: 'playlists', label: '播放列表', Icon: ListMusic },
                        ].map(({ id, label, Icon }) => (
                            <button
                                key={id}
                                onClick={() => setView(id)}
                                className={`
                                    w-full py-3 px-2 rounded-xl flex items-center justify-center md:justify-start transition-colors
                                    ${view === id 
                                        ? 'bg-indigo-200 text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-300 font-semibold' 
                                        : 'text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800'
                                    }
                                `}
                            >
                                <Icon size={24} className="shrink-0 mr-0 md:mr-3" />
                                <span className="hidden md:inline">{label}</span>
                            </button>
                        ))}
                    </div>
                    
                    {/* 上传按钮 (M3 FAB 模拟) */}
                    <button
                        onClick={handleFilePickerClick}
                        className="mt-6 md:mt-10 p-4 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 transition-all duration-200"
                        title="上传本地音乐文件"
                    >
                        <Upload size={24} />
                    </button>
                </M3Card>

                {/* 文件输入元素，隐藏但可点击 */}
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileUpload} 
                    multiple 
                    accept=".mp3,.flac,.wav,.ogg,.m4a"
                    style={{ display: 'none' }} 
                />

                {/* --- 主要内容区域 (歌曲列表) --- */}
                <div className="flex-1 flex flex-col min-h-0">
                    <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* 歌曲列表 */}
                        <M3Card className="lg:col-span-2 flex flex-col min-h-full">
                            {renderMainContent()}
                        </M3Card>

                        {/* 专辑信息与歌词 */}
                        <M3Card className="hidden lg:block lg:col-span-1 p-0 flex flex-col overflow-hidden">
                             {currentSong ? (
                                <div className="flex flex-col h-full">
                                    {/* 歌曲信息卡片 */}
                                    <div className="p-6 text-center shrink-0">
                                        <img 
                                            src={currentSong.albumArtUrl} 
                                            alt="Album Art" 
                                            className="w-full h-auto max-w-xs mx-auto rounded-3xl shadow-xl object-cover aspect-square mb-4"
                                        />
                                        <h3 className="text-xl font-bold text-indigo-800 dark:text-indigo-200 truncate">{currentSong.title}</h3>
                                        <p className="text-md text-zinc-500 dark:text-zinc-400">{currentSong.artist}</p>
                                    </div>
                                    
                                    {/* 歌词区域 */}
                                    <div className="flex-1 min-h-[100px] overflow-hidden">
                                        {LyricsPanel()}
                                    </div>
                                </div>
                             ) : (
                                <div className="p-6 text-center text-zinc-500">
                                    <Maximize className="w-8 h-8 mx-auto mb-3" />
                                    <p>请选择一首歌曲开始播放。</p>
                                </div>
                             )}
                        </M3Card>
                    </div>
                </div>
            </div>

            {/* --- 底部播放器栏 (M3 Elevated Container 模拟) --- */}
            <M3Card className="mt-4 p-3 md:p-4 flex items-center justify-between sticky bottom-0 z-10">
                
                {/* 左侧：专辑封面与信息 */}
                <div className="flex items-center w-1/3 min-w-0">
                    {currentSong ? (
                        <>
                            <img 
                                src={currentSong.albumArtUrl} 
                                alt="Album Art" 
                                className="w-12 h-12 rounded-lg object-cover mr-4 shrink-0 hidden sm:block"
                            />
                            <div className="min-w-0 truncate">
                                <p className="font-semibold truncate text-indigo-800 dark:text-indigo-200">{currentSong.title}</p>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate">{currentSong.artist}</p>
                            </div>
                        </>
                    ) : (
                        <div className="text-zinc-500 dark:text-zinc-400">未选择歌曲</div>
                    )}
                </div>

                {/* 中间：播放控制 */}
                <div className="flex flex-col items-center w-1/3 space-y-2">
                    {/* 控制按钮 */}
                    <div className="flex space-x-4 items-center">
                        <M3Button Icon={Shuffle} onClick={() => setIsShuffle(!isShuffle)} active={isShuffle} label="随机播放" />
                        <M3Button Icon={SkipBack} onClick={playPrevious} label="上一首" />
                        <M3Button 
                            Icon={isPlaying ? Pause : Play} 
                            onClick={currentSong ? togglePlayPause : null} 
                            active={isPlaying} 
                            large={true}
                            label={isPlaying ? "暂停" : "播放"}
                        />
                        <M3Button Icon={SkipForward} onClick={() => playNext(false)} label="下一首" />
                        <M3Button Icon={Repeat} onClick={() => setIsRepeat(!isRepeat)} active={isRepeat} label="循环播放" />
                    </div>
                    
                    {/* 进度条 */}
                    <div className="w-full flex items-center text-xs text-zinc-500 dark:text-zinc-400">
                        <span>{formatTime(currentTime)}</span>
                        <input
                            type="range"
                            min="0"
                            max={duration}
                            value={currentTime}
                            onChange={(e) => {
                                const time = parseFloat(e.target.value);
                                audioRef.current.currentTime = time;
                                setCurrentTime(time);
                            }}
                            className="flex-1 mx-2 h-1 bg-indigo-200 appearance-none rounded-full cursor-pointer 
                                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 
                                [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-indigo-600 
                                [&::-webkit-slider-thumb]:rounded-full"
                            disabled={!currentSong}
                        />
                        <span>{formatTime(duration)}</span>
                    </div>
                </div>

                {/* 右侧：音量和收藏 */}
                <div className="flex items-center justify-end w-1/3 space-x-4">
                    {currentSong && (
                        <M3Button 
                            Icon={Heart} 
                            onClick={() => toggleFavorite(currentSong.id)} 
                            active={currentSong.isFavorite} 
                            label="收藏歌曲"
                        />
                    )}
                    <Volume2 size={20} className="text-zinc-500 dark:text-zinc-400 hidden md:block" />
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        defaultValue="1"
                        onChange={(e) => audioRef.current.volume = parseFloat(e.target.value)}
                        className="w-20 h-1 bg-indigo-200 appearance-none rounded-full cursor-pointer hidden md:block
                            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 
                            [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-indigo-600 
                            [&::-webkit-slider-thumb]:rounded-full"
                    />
                </div>
            </M3Card>
        </div>
    );
};

export default App;