import { useState, useEffect, useCallback } from 'react';
import {
  Film,
  Tv,
  Star,
  Plus,
  Search,
  LogOut,
  LogIn,
  BookMarked,
  Compass,
  ShieldCheck,
  Edit3,
  Trash2,
  X,
  Eye,
  EyeOff,
  Check,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  User as UserIcon,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { authAPI, catalogAPI, libraryAPI } from './api';

const STATUS_META = {
  planned: {
    label: 'В планах',
    icon: Clock,
    color: 'text-slate-200 bg-slate-800/90 border-slate-700',
  },
  watched: {
    label: 'Просмотрено',
    icon: CheckCircle2,
    color: 'text-emerald-300 bg-emerald-950/70 border-emerald-800/70',
  },
};

const MEDIA_LABELS = {
  movie: 'Фильм',
  series: 'Сериал',
};

function PosterImage({ src, alt, mediaType }) {
  const [imgError, setImgError] = useState(false);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setImgError(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex flex-col items-center justify-center text-slate-600 gap-2 p-4 text-center">
      {mediaType === 'series' ? (
        <Tv className="w-12 h-12 text-slate-600" />
      ) : (
        <Film className="w-12 h-12 text-slate-600" />
      )}
      <span className="text-xs text-slate-500">Нет постера</span>
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'library' | 'admin'
  const [user, setUser] = useState(null);
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'admin';

  // Данные
  const [catalogItems, setCatalogItems] = useState([]);
  const [libraryItems, setLibraryItems] = useState([]);
  const [pendingItems, setPendingItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Toast с быстрым переходом к оцениванию
  const [toast, setToast] = useState(null); // { message, libraryItem }

  // Фильтры каталога
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogMediaFilter, setCatalogMediaFilter] = useState('');

  // Фильтры библиотеки (pill tabs для типа + селект статуса)
  const [libraryMediaFilter, setLibraryMediaFilter] = useState(''); // '' | 'movie' | 'series'
  const [libraryStatusFilter, setLibraryStatusFilter] = useState(''); // '' | 'planned' | 'watched'

  // Модалки
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [selectedCatalogItem, setSelectedCatalogItem] = useState(null);

  // Модалка редактирования записи в библиотеке
  const [editingLibraryItem, setEditingLibraryItem] = useState(null);
  const [libraryForm, setLibraryForm] = useState({
    status: 'planned',
    rating: '',
    review_text: '',
    publish_review: false,
  });

  // Модалка предложения / создания тайтла в каталоге
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogForm, setCatalogForm] = useState({
    media_type: 'movie',
    title: '',
    description: '',
    image_url: '',
  });

  // Модалка модерации заявки админом
  const [moderatingItem, setModeratingItem] = useState(null);
  const [moderateForm, setModerateForm] = useState({
    media_type: 'movie',
    title: '',
    description: '',
    image_url: '',
  });

  // Формы авторизации и профиля
  const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' });
  const [profileForm, setProfileForm] = useState({ username: '', bio: '' });

  // Быстрая карта catalog_item_id -> libraryItem для отметки «✓ В библиотеке»
  const libraryByCatalogId = new Map(
    libraryItems.map((item) => [item.catalog_item_id, item])
  );

  const showToast = useCallback((message, libraryItem = null) => {
    setToast({ message, libraryItem });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('mediadiary_token');
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const res = await authAPI.me();
      setUser(res.data);
      setProfileForm({
        username: res.data.username || '',
        bio: res.data.bio || '',
      });
    } catch {
      localStorage.removeItem('mediadiary_token');
      setUser(null);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50, offset: 0 };
      if (catalogMediaFilter) params.media_type = catalogMediaFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await catalogAPI.getItems(params);
      setCatalogItems(res.data.items || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось загрузить каталог');
    } finally {
      setLoading(false);
    }
  }, [catalogMediaFilter, searchQuery]);

  const loadLibrary = useCallback(async () => {
    if (!user) {
      setLibraryItems([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50, offset: 0 };
      if (libraryMediaFilter) params.media_type = libraryMediaFilter;
      if (libraryStatusFilter) params.watching_status = libraryStatusFilter;
      const res = await libraryAPI.getItems(params);
      setLibraryItems(res.data.items || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось загрузить библиотеку');
    } finally {
      setLoading(false);
    }
  }, [user, libraryMediaFilter, libraryStatusFilter]);

  const loadPending = useCallback(async () => {
    if (!user || !isAdmin) {
      setPendingItems([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await catalogAPI.getPendingItems({ limit: 50, offset: 0 });
      setPendingItems(res.data.items || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось загрузить заявки');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

useEffect(() => {
  if (user) {
    loadLibrary();
    if (isAdmin) {
      loadPending();
    } else {
      setPendingItems([]);
    }
  } else {
    setLibraryItems([]);
    setPendingItems([]);
  }
}, [user, isAdmin, loadLibrary, loadPending]);

  useEffect(() => {
    if (activeTab === 'catalog') {
      loadCatalog();
    } else if (activeTab === 'library') {
      loadLibrary();
    } else if (activeTab === 'admin') {
      loadPending();
    }
  }, [activeTab, loadCatalog, loadLibrary, loadPending]);

  const openCatalogDetail = async (id) => {
    try {
      const res = await catalogAPI.getItemDetail(id);
      setSelectedCatalogItem(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка загрузки карточки');
    }
  };

  const openEditLibraryModal = (item) => {
    setEditingLibraryItem(item);
    setLibraryForm({
      status: item.status === 'watched' ? 'watched' : 'planned',
      rating: item.rating ?? '',
      review_text: item.review_text || '',
      publish_review: Boolean(item.publish_review),
    });
  };

  const handleAddToLibrary = async (e, catalogItem) => {
    e.stopPropagation();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    const existing = libraryByCatalogId.get(catalogItem.id);
    if (existing) {
      openEditLibraryModal(existing);
      return;
    }

    setError('');
    try {
      const res = await libraryAPI.createItem({
        catalog_item_id: catalogItem.id,
        status: 'planned',
        publish_review: false,
      });
      await loadLibrary();
      showToast(
        `«${catalogItem.title}» добавлен в библиотеку`,
        res.data
      );
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось добавить в библиотеку');
    }
  };

  const handleSaveLibraryItem = async (e) => {
    e.preventDefault();
    if (!editingLibraryItem) return;
    setError('');
    try {
      await libraryAPI.updateItem(editingLibraryItem.id, {
        status: libraryForm.status,
        rating: libraryForm.rating === '' ? null : Number(libraryForm.rating),
        review_text: libraryForm.review_text.trim() || null,
        publish_review: libraryForm.publish_review,
      });
      setEditingLibraryItem(null);
      await loadLibrary();
      await loadCatalog();
      showToast('Изменения сохранены');
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось обновить запись');
    }
  };

  const handleDeleteLibraryItem = async (id) => {
    if (!window.confirm('Удалить тайтл из библиотеки? Опубликованный отзыв тоже будет удалён.')) {
      return;
    }
    try {
      await libraryAPI.deleteItem(id);
      await loadLibrary();
      await loadCatalog();
      showToast('Удалено из библиотеки');
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось удалить запись');
    }
  };

  const handleCreateCatalogItem = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await catalogAPI.createItem({
        media_type: catalogForm.media_type,
        title: catalogForm.title.trim(),
        description: catalogForm.description.trim() || null,
        image_url: catalogForm.image_url.trim() || null,
      });
      setCatalogModalOpen(false);
      setCatalogForm({ media_type: 'movie', title: '', description: '', image_url: '' });
      if (res.data.status === 'approved' || res.data.status === 'APPROVED') {
        await loadCatalog();
        showToast('Тайтл добавлен в каталог');
      } else {
        showToast('Заявка отправлена на модерацию администратору');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось отправить тайтл');
    }
  };

  const openModerateModal = (item) => {
    setModeratingItem(item);
    setModerateForm({
      media_type: item.media_type,
      title: item.title,
      description: item.description || '',
      image_url: item.image_url || '',
    });
  };

  const handleModerateSubmit = async (decision) => {
    if (!moderatingItem) return;
    setError('');
    try {
      await catalogAPI.moderateItem(moderatingItem.id, {
  media_type: moderateForm.media_type,
  title: moderateForm.title.trim(),
  description: moderateForm.description.trim() || null,
  image_url: moderateForm.image_url.trim() || null,
  status: decision.toLowerCase(), // 'approved' | 'rejected'
});
setModeratingItem(null);
await loadPending();
await loadCatalog();
showToast(
  decision.toLowerCase() === 'approved' ? 'Заявка одобрена и опубликована' : 'Заявка отклонена'
);
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка модерации');
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (authMode === 'login') {
        const res = await authAPI.login({
          email: authForm.email,
          password: authForm.password,
        });
        if (res.data.access_token) {
          localStorage.setItem('mediadiary_token', res.data.access_token);
        }
      } else {
        await authAPI.register({
          username: authForm.username,
          email: authForm.email,
          password: authForm.password,
        });
        const res = await authAPI.login({
          email: authForm.email,
          password: authForm.password,
        });
        if (res.data.access_token) {
          localStorage.setItem('mediadiary_token', res.data.access_token);
        }
      }
      await loadUser();
      setAuthModalOpen(false);
      setAuthForm({ username: '', email: '', password: '' });
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка авторизации');
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await authAPI.updateMe({
        username: profileForm.username.trim(),
        bio: profileForm.bio.trim() || null,
      });
      await loadUser();
      await loadCatalog();
      setProfileModalOpen(false);
      showToast('Профиль обновлён');
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось обновить профиль');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('mediadiary_token');
    setUser(null);
    setLibraryItems([]);
    setPendingItems([]);
    setActiveTab('catalog');
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f8fafc] flex flex-col">
      {/* Навигация */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0f172a]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <button
              onClick={() => setActiveTab('catalog')}
              className="flex items-center gap-2 text-xl font-bold tracking-tight cursor-pointer"
            >
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Film className="w-5 h-5" />
              </span>
              <span>
                Media<span className="text-amber-400">Diary</span>
              </span>
            </button>

            <nav className="flex items-center gap-1 bg-slate-900/70 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab('catalog')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Compass className="w-4 h-4" />
                Каталог
              </button>

              <button
                onClick={() => (!user ? setAuthModalOpen(true) : setActiveTab('library'))}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  activeTab === 'library'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <BookMarked className="w-4 h-4" />
                Библиотека
              </button>

              {isAdmin && (
<button
  onClick={() => setActiveTab('admin')}
  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
    activeTab === 'admin'
      ? 'bg-amber-500 text-slate-950'
      : 'text-amber-300 hover:bg-slate-800'
  }`}
>
  <ShieldCheck className="w-4 h-4" />
  Админка
  {pendingItems.length > 0 && (
    <span className="ml-0.5 px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-500 text-slate-950">
      {pendingItems.length}
    </span>
  )}
</button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <button
                  onClick={() => setCatalogModalOpen(true)}
                  className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isAdmin ? 'Создать тайтл' : 'Предложить тайтл'}
                </button>

                <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
                  <button
                    onClick={() => {
                      setProfileForm({ username: user.username || '', bio: user.bio || '' });
                      setProfileModalOpen(true);
                    }}
                    title="Редактировать профиль"
                    className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-slate-800 transition cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-400 uppercase">
                      {user.username?.[0] || 'U'}
                    </div>
                    <span className="hidden md:inline text-sm text-slate-200 font-medium">
                      {user.username}
                    </span>
                  </button>
                  <button
                    onClick={handleLogout}
                    title="Выйти"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Войти
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Основной контент */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-rose-950/60 border border-rose-800/70 text-rose-200 text-sm flex items-center justify-between">
            <span>{typeof error === 'string' ? error : JSON.stringify(error)}</span>
            <button onClick={() => setError('')} className="text-rose-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Заголовок и фильтры */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {activeTab === 'catalog'
                ? 'Каталог тайтлов'
                : activeTab === 'library'
                ? 'Моя библиотека'
                : 'Модерация каталога'}
            </h1>
            <p className="text-slate-400 mt-1 text-sm">
              {activeTab === 'catalog'
                ? 'Единый каталог: добавляйте тайтлы в библиотеку, оценивайте и публикуйте рецензии'
                : activeTab === 'library'
                ? 'Переключайте тип контента, выставляйте оценки и управляйте публикацией отзывов'
                : 'Проверяйте заявки пользователей, правьте данные при необходимости и одобряйте'}
            </p>
          </div>

          {activeTab === 'catalog' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по названию..."
                  className="pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 w-56"
                />
              </div>
              <select
                value={catalogMediaFilter}
                onChange={(e) => setCatalogMediaFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="">Все типы</option>
                <option value="movie">Фильмы</option>
                <option value="series">Сериалы</option>
              </select>
            </div>
          )}

          {activeTab === 'library' && (
            <div className="flex flex-wrap items-center gap-3">
              {/* Pill-кнопки переключения Фильмы / Сериалы внутри библиотеки */}
              <div className="inline-flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800">
                {[
                  { value: '', label: 'Все' },
                  { value: 'movie', label: 'Фильмы' },
                  { value: 'series', label: 'Сериалы' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setLibraryMediaFilter(tab.value)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      libraryMediaFilter === tab.value
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                value={libraryStatusFilter}
                onChange={(e) => setLibraryStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="">Все статусы</option>
                <option value="planned">В планах</option>
                <option value="watched">Просмотрено</option>
              </select>
            </div>
          )}
        </div>

        {/* Сетка контента */}
        {loading ? (
          <div className="text-center py-20 text-slate-400">Загрузка...</div>
        ) : activeTab === 'catalog' ? (
          catalogItems.length === 0 ? (
            <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-dashed border-slate-800">
              <Film className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">В каталоге пока пусто.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
              {catalogItems.map((item) => {
                const inLibrary = libraryByCatalogId.get(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => openCatalogDetail(item.id)}
                    className="group bg-[#1e293b] border border-slate-700/80 rounded-2xl overflow-hidden hover:border-amber-500/60 transition cursor-pointer flex flex-col shadow-md"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                      <PosterImage src={item.image_url} alt={item.title} mediaType={item.media_type} />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-950/80 backdrop-blur-sm text-slate-200 border border-slate-700/80">
                        {MEDIA_LABELS[item.media_type] || item.media_type}
                      </span>
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-sm border border-amber-500/40 text-amber-300 text-xs font-bold">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {item.avg_rating != null ? Number(item.avg_rating).toFixed(1) : '—'}
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-white group-hover:text-amber-300 transition line-clamp-2">
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-700/70 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Оценок: {item.ratings_count ?? 0}</span>
                          <span>Ревью: {item.reviews_count ?? 0}</span>
                        </div>

                        <button
                          onClick={(e) => handleAddToLibrary(e, item)}
                          className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            inLibrary
                              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/70 hover:bg-emerald-900/80'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {inLibrary ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> В библиотеке
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" /> В библиотеку
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === 'library' ? (
          libraryItems.length === 0 ? (
            <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-dashed border-slate-800">
              <BookMarked className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 mb-4">В библиотеке пока нет тайтлов по выбранным фильтрам.</p>
              <button
                onClick={() => setActiveTab('catalog')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                Перейти в каталог
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
              {libraryItems.map((item) => {
                const statusMeta = STATUS_META[item.status] || STATUS_META.planned;
                const StatusIcon = statusMeta.icon;
                return (
                  <div
                    key={item.id}
                    className="group bg-[#1e293b] border border-slate-700/80 rounded-2xl overflow-hidden flex flex-col shadow-md"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                      <PosterImage src={item.image_url} alt={item.title} mediaType={item.media_type} />
                      <span
                        className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border backdrop-blur-sm ${statusMeta.color}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusMeta.label}
                      </span>
                      {item.rating != null && (
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-sm border border-amber-500/40 text-amber-300 text-xs font-bold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {item.rating}
                        </div>
                      )}
                      <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950/80 backdrop-blur-sm border border-slate-700/80 text-slate-300">
                        {item.publish_review ? (
                          <>
                            <Eye className="w-3 h-3 text-emerald-400" /> Публично
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3 text-slate-400" /> Приватно
                          </>
                        )}
                      </span>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-white line-clamp-2">
                          {item.title}
                        </h3>
                        {item.review_text && (
                          <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 italic">
                            “{item.review_text}”
                          </p>
                        )}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-700/70 flex items-center justify-between gap-2">
                        <button
                          onClick={() => openEditLibraryModal(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Оценить
                        </button>
                        <button
                          onClick={() => handleDeleteLibraryItem(item.id)}
                          title="Удалить"
                          className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/50 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : pendingItems.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-dashed border-slate-800">
            <ShieldCheck className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">Заявок на модерацию пока нет.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className="bg-[#1e293b] border border-amber-500/30 rounded-2xl p-4 flex gap-4 shadow-md"
              >
                <div className="w-24 aspect-[2/3] rounded-xl overflow-hidden bg-slate-900 shrink-0">
                  <PosterImage src={item.image_url} alt={item.title} mediaType={item.media_type} />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                      {MEDIA_LABELS[item.media_type]} • PENDING
                    </span>
                    <h3 className="text-base font-bold text-white mt-0.5 truncate">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-3">{item.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <button
                      onClick={() => openModerateModal(item)}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                    >
                      Проверить
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Toast с быстрым переходом к оцениванию */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-[#1e293b] border border-amber-500/50 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm min-w-0">
              <p className="text-white font-medium">{toast.message}</p>
              {toast.libraryItem && (
                <button
                  onClick={() => {
                    const target = toast.libraryItem;
                    setToast(null);
                    openEditLibraryModal(target);
                  }}
                  className="text-xs text-amber-400 hover:text-amber-300 underline mt-1 cursor-pointer"
                >
                  Нажмите, чтобы оценить и написать отзыв →
                </button>
              )}
            </div>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Модалка детальной карточки каталога */}
      {selectedCatalogItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row gap-6 mb-6">
              <div className="w-40 sm:w-48 shrink-0 aspect-[2/3] rounded-xl overflow-hidden border border-slate-700 bg-slate-900 mx-auto sm:mx-0">
                <PosterImage
                  src={selectedCatalogItem.image_url}
                  alt={selectedCatalogItem.title}
                  mediaType={selectedCatalogItem.media_type}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                      {MEDIA_LABELS[selectedCatalogItem.media_type]}
                    </span>
                    <h2 className="text-2xl font-bold text-white mt-1">{selectedCatalogItem.title}</h2>
                  </div>
                  <button
                    onClick={() => setSelectedCatalogItem(null)}
                    className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {selectedCatalogItem.description && (
                  <p className="text-slate-300 text-sm mt-3 leading-relaxed">
                    {selectedCatalogItem.description}
                  </p>
                )}

                <div className="flex items-center gap-4 mt-5 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                  <div className="flex items-center gap-1.5 text-amber-400 text-2xl font-bold">
                    <Star className="w-6 h-6 fill-amber-400" />
                    {selectedCatalogItem.avg_rating != null
                      ? Number(selectedCatalogItem.avg_rating).toFixed(1)
                      : '—'}
                  </div>
                  <div className="text-xs text-slate-400 space-y-0.5">
                    <div>Всего оценок: {selectedCatalogItem.ratings_count ?? 0}</div>
                    <div>Опубликовано ревью: {selectedCatalogItem.reviews?.length ?? 0}</div>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="text-base font-semibold text-white mb-3">Рецензии пользователей</h3>
            {selectedCatalogItem.reviews?.length > 0 ? (
              <div className="space-y-3">
                {selectedCatalogItem.reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-amber-300">{rev.author_username}</span>
                      {rev.rating != null && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          {rev.rating}/10
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-300">{rev.review_text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">Пока нет опубликованных рецензий.</p>
            )}
          </div>
        </div>
      )}

      {/* Модалка оценивания и отзыва в библиотеке */}
      {editingLibraryItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLibraryItem}
            className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-amber-400 font-semibold">В вашей библиотеке</p>
                <h2 className="text-xl font-bold text-white">{editingLibraryItem.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingLibraryItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Статус</label>
                <select
                  value={libraryForm.status}
                  onChange={(e) => setLibraryForm({ ...libraryForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="planned">В планах</option>
                  <option value="watched">Просмотрено</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Оценка (1–10)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={libraryForm.rating}
                  onChange={(e) => setLibraryForm({ ...libraryForm, rating: e.target.value })}
                  placeholder="Без оценки"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Отзыв</label>
              <textarea
                rows={4}
                value={libraryForm.review_text}
                onChange={(e) => setLibraryForm({ ...libraryForm, review_text: e.target.value })}
                placeholder="Ваши впечатления..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={libraryForm.publish_review}
                onChange={(e) => setLibraryForm({ ...libraryForm, publish_review: e.target.checked })}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-sm text-slate-200">Опубликовать отзыв в общем каталоге</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLibraryItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Модалка предложения / создания тайтла в каталоге */}
      {catalogModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCatalogItem}
            className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {isAdmin ? 'Создать тайтл в каталоге' : 'Предложить тайтл в каталог'}
              </h2>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Тип</label>
              <select
                value={catalogForm.media_type}
                onChange={(e) => setCatalogForm({ ...catalogForm, media_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              >
                <option value="movie">Фильм</option>
                <option value="series">Сериал</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Название *</label>
              <input
                required
                type="text"
                value={catalogForm.title}
                onChange={(e) => setCatalogForm({ ...catalogForm, title: e.target.value })}
                placeholder="Например: Начало"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" /> URL постера
              </label>
              <input
                type="url"
                value={catalogForm.image_url}
                onChange={(e) => setCatalogForm({ ...catalogForm, image_url: e.target.value })}
                placeholder="https://example.com/poster.jpg"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Описание</label>
              <textarea
                rows={3}
                value={catalogForm.description}
                onChange={(e) => setCatalogForm({ ...catalogForm, description: e.target.value })}
                placeholder="Краткое описание..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                {isAdmin ? 'Опубликовать' : 'Отправить заявку'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Модалка модерации админа */}
      {moderatingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Модерация заявки #{moderatingItem.id}</h2>
              <button
                onClick={() => setModeratingItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Тип</label>
              <select
                value={moderateForm.media_type}
                onChange={(e) => setModerateForm({ ...moderateForm, media_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              >
                <option value="movie">Фильм</option>
                <option value="series">Сериал</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Название</label>
              <input
                type="text"
                value={moderateForm.title}
                onChange={(e) => setModerateForm({ ...moderateForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">URL постера</label>
              <input
                type="url"
                value={moderateForm.image_url}
                onChange={(e) => setModerateForm({ ...moderateForm, image_url: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Описание</label>
              <textarea
                rows={3}
                value={moderateForm.description}
                onChange={(e) => setModerateForm({ ...moderateForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => handleModerateSubmit('REJECTED')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-800 text-sm font-semibold cursor-pointer"
              >
                <XCircle className="w-4 h-4" /> Отклонить
              </button>
              <button
                onClick={() => handleModerateSubmit('APPROVED')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" /> Одобрить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модалка профиля */}
      {profileModalOpen && user && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleProfileSave}
            className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-amber-400" /> Профиль
              </h2>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Имя пользователя</label>
              <input
                required
                type="text"
                value={profileForm.username}
                onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">О себе</label>
              <textarea
                rows={2}
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Модалка авторизации */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAuthSubmit}
            className="bg-[#1e293b] border border-slate-700 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {authMode === 'login' ? 'Вход в MediaDiary' : 'Регистрация'}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Имя пользователя</label>
                <input
                  required
                  type="text"
                  value={authForm.username}
                  onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <input
                required
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Пароль</label>
              <input
                required
                type="password"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold cursor-pointer"
            >
              {authMode === 'login' ? 'Войти' : 'Создать аккаунт'}
            </button>

            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="w-full text-center text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
            >
              {authMode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;