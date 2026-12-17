import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, Sparkles, User, LogOut, Settings, Menu, X, MapPin, Camera, BookOpen, Calendar, Heart, Compass, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTrips } from '../context/TripContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/axios';

export default function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { trips, notifications, markNotificationAsRead, markAllNotificationsAsRead } = useTrips();
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState({ trips: [], destinations: [], memories: [], journals: [], festivals: [], wishlist: [] });
  const searchInputRef = useRef(null);
  const searchBoxRef = useRef(null);
  const searchReqIdRef = useRef(0);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Focus on Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setShowSearchDropdown(false);
      }
    };
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults({ trips: [], destinations: [], memories: [], journals: [], festivals: [], wishlist: [] });
      setSearchLoading(false);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      const lower = q.toLowerCase();

      const matchedTrips = (trips || [])
        .filter((t) =>
          (t.destinationName || '').toLowerCase().includes(lower) ||
          (t.title || '').toLowerCase().includes(lower) ||
          (t.destination?.name || '').toLowerCase().includes(lower) ||
          (t.destination?.city || '').toLowerCase().includes(lower) ||
          (t.destination?.country || '').toLowerCase().includes(lower)
        )
        .slice(0, 3);

      const [destRes, memRes, festRes, wishRes, jourRes] = await Promise.allSettled([
        api.get(`/destinations/search?q=${encodeURIComponent(q)}`),
        api.get(`/memory?q=${encodeURIComponent(q)}`),
        api.get(`/festivals/search?q=${encodeURIComponent(q)}`),
        api.get(`/users/wishlist?q=${encodeURIComponent(q)}`),
        api.get('/journal'),
      ]);

      if (reqId !== searchReqIdRef.current) return;

      const destinations = destRes.status === 'fulfilled' ? (destRes.value?.data || []).slice(0, 3) : [];
      const memories = memRes.status === 'fulfilled' ? (memRes.value?.data || []).slice(0, 3) : [];
      const festivals = festRes.status === 'fulfilled' ? (festRes.value?.data?.festivals || []).slice(0, 3) : [];
      const wishlist = wishRes.status === 'fulfilled' ? (wishRes.value?.data || []).slice(0, 3) : [];
      const journals = jourRes.status === 'fulfilled'
        ? (jourRes.value?.data || [])
            .filter((j) =>
              (j.title || '').toLowerCase().includes(lower) ||
              (j.summary || '').toLowerCase().includes(lower) ||
              (j.trip?.destinationName || '').toLowerCase().includes(lower)
            )
            .slice(0, 3)
        : [];

      setSearchResults({ trips: matchedTrips, destinations, memories, journals, festivals, wishlist });
      setSearchLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, trips]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSearchDropdown(false);
      navigate(`/explore?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  const handleSelectResult = (path) => {
    setShowSearchDropdown(false);
    setSearchQuery('');
    navigate(path);
  };

  const totalMatches =
    searchResults.trips.length +
    searchResults.destinations.length +
    searchResults.memories.length +
    searchResults.journals.length +
    searchResults.festivals.length +
    searchResults.wishlist.length;

  return (
    <header className="h-20 bg-transparent sticky top-0 z-20 px-4 md:px-8 flex items-center justify-between md:ml-72 bg-white/80 backdrop-blur-md md:bg-transparent">
      {/* Mobile Menu Toggle */}
      <button onClick={onMenuClick} className="md:hidden p-2 -ml-2 text-gray-600 hover:text-black">
        <Menu className="w-6 h-6" />
      </button>

      {/* Global Search Bar */}
      <div ref={searchBoxRef} className="hidden md:flex items-center gap-3 w-[450px] relative">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 text-[#8B8B8B] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setShowSearchDropdown(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchDropdown(true);
            }}
            placeholder="Search destinations, trips, memories, journals..."
            className="w-full bg-white text-xs text-[#2A2A2A] placeholder-[#8B8B8B] pl-10 pr-16 py-3 rounded-full focus:outline-none focus:border-[#E5E5E7] transition-all shadow-sm border border-[#E5E5E7]/50"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setShowSearchDropdown(false);
                searchInputRef.current?.focus();
              }}
              className="absolute right-10 top-1/2 -translate-y-1/2 text-[#8B8B8B] hover:text-[#1A1A1A] p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-semibold text-[#8B8B8B] bg-black/[0.04] px-1.5 py-0.5 rounded border border-black/[0.06] pointer-events-none">
            ⌘K
          </kbd>
        </form>

        {showSearchDropdown && searchQuery.trim().length >= 2 && (
          <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#E5E5E7]/60 rounded-2xl shadow-2xl z-50 max-h-96 overflow-y-auto p-2 animate-fade-in">
            {searchLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#8B8B8B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#355E4B]" />
                <span>Searching across WayMark...</span>
              </div>
            ) : totalMatches === 0 ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-[#8B8B8B]">No saved matches found for "{searchQuery.trim()}".</p>
                <button
                  type="button"
                  onClick={() => handleSelectResult(`/explore?q=${encodeURIComponent(searchQuery.trim())}`)}
                  className="text-xs font-bold text-[#355E4B] hover:underline"
                >
                  Search in Explore →
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {searchResults.trips.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Trips</p>
                    {searchResults.trips.map((t) => (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => handleSelectResult(`/trip-details/${t._id}`)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#355E4B] shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{t.destinationName || t.title}</span>
                        <span className="ml-auto text-[10px] text-[#8B8B8B] shrink-0">{t.status}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.destinations.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Destinations</p>
                    {searchResults.destinations.map((d) => (
                      <button
                        key={d._id}
                        type="button"
                        onClick={() => handleSelectResult(`/explore?q=${encodeURIComponent(d.name)}`)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{d.name}</span>
                        <span className="ml-auto text-[10px] text-[#8B8B8B] shrink-0">{d.country}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.memories.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Memories</p>
                    {searchResults.memories.map((m) => (
                      <button
                        key={m._id}
                        type="button"
                        onClick={() => handleSelectResult('/memories')}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{m.summary || 'Travel Memory'}</span>
                        {m.locationName && <span className="ml-auto text-[10px] text-[#8B8B8B] shrink-0">{m.locationName}</span>}
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.journals.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Journals</p>
                    {searchResults.journals.map((j) => (
                      <button
                        key={j._id}
                        type="button"
                        onClick={() => handleSelectResult('/journal')}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#355E4B] shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{j.title}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.festivals.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Festivals</p>
                    {searchResults.festivals.map((f) => (
                      <button
                        key={f._id}
                        type="button"
                        onClick={() => handleSelectResult('/festivals')}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{f.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.wishlist.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#8B8B8B] uppercase tracking-wider">Wishlist</p>
                    {searchResults.wishlist.map((w) => (
                      <button
                        key={w._id}
                        type="button"
                        onClick={() => handleSelectResult('/wishlist')}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F5F7F2] text-left transition-colors"
                      >
                        <Heart className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        <span className="text-xs font-semibold text-[#1A1A1A] truncate">{w.destination?.name || w.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-1 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => handleSelectResult(`/explore?q=${encodeURIComponent(searchQuery.trim())}`)}
                    className="w-full text-center text-[11px] font-bold text-[#355E4B] py-1.5 hover:underline"
                  >
                    Explore "{searchQuery.trim()}" →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 md:gap-4 ml-auto">
        {/* Quick AI Planner Button */}
        <button
          onClick={() => navigate('/planner')}
          className="hidden md:flex items-center gap-2 bg-[#0F2B24] hover:bg-[#0A1F1A] text-white font-medium text-xs px-5 py-2.5 rounded-full transition-all shadow-md"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Plan with AI</span>
        </button>

        {/* Notifications Icon */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifMenu(!showNotifMenu);
              setShowProfileMenu(false);
            }}
            className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-white border border-[#E5E5E7]/50 flex items-center justify-center text-[#2A2A2A] hover:bg-black/[0.02] transition-colors relative shadow-sm"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="w-2.5 h-2.5 bg-[#EF4444] border-2 border-white rounded-full absolute top-1.5 md:top-2 right-1.5 md:right-2" />
            )}
          </button>

          {showNotifMenu && (
            <div className="absolute right-0 mt-2 w-72 md:w-80 bg-white border border-[#E5E5E7]/50 rounded-2xl p-4 shadow-2xl z-50 animate-fade-in">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
                <h4 className="text-[11px] font-bold text-[#1A1A1A] uppercase tracking-wider">Notifications</h4>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <>
                      <span className="text-[10px] text-amber-500 font-bold bg-amber-50 px-2 py-0.5 rounded-full">{unreadCount} New</span>
                      <button
                        onClick={markAllNotificationsAsRead}
                        className="text-[10px] text-[#8B8B8B] hover:text-[#2A2A2A] font-semibold"
                      >
                        Clear all
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#8B8B8B] text-center py-4">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id || n._id}
                      onClick={() => markNotificationAsRead(n.id || n._id)}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                        n.isRead ? 'bg-[#FAFAFA] border-transparent opacity-75' : 'bg-white border-gray-100 shadow-sm hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-1">
                        <p className="font-bold text-[#1A1A1A]">{n.title}</p>
                        <span className="text-[9px] text-[#8B8B8B] shrink-0 ml-2">{new Date(n.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-[11px] text-[#8B8B8B] line-clamp-2">{n.message}</p>
                    </div>
                  ))
                )}
              </div>

              <button
                onClick={() => {
                  setShowNotifMenu(false);
                  navigate('/notifications');
                }}
                className="w-full text-center text-[11px] font-bold text-amber-500 mt-3 pt-3 border-t border-gray-100 hover:text-amber-600 transition-colors"
              >
                View Notifications Center →
              </button>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative">
          <button
            onClick={() => {
              setShowProfileMenu(!showProfileMenu);
              setShowNotifMenu(false);
            }}
            className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-white border border-[#E5E5E7]/50 overflow-hidden shadow-sm hover:border-gray-300 transition-all focus:outline-none"
          >
            {user?.avatar ? (
              <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-[#FAFAFA] flex items-center justify-center text-[#8B8B8B]">
                <User className="w-4 h-4 md:w-5 md:h-5" />
              </div>
            )}
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E5E5E7]/50 rounded-2xl p-2 shadow-2xl z-50 animate-fade-in">
              <div className="p-3 border-b border-gray-100 mb-2">
                <p className="text-sm font-bold text-[#1A1A1A] truncate">{user?.name || 'Explorer'}</p>
                <p className="text-[10px] text-[#8B8B8B] truncate mt-0.5">{user?.email}</p>
              </div>

              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  navigate('/profile');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#4A4A4A] hover:bg-[#FAFAFA] transition-colors"
              >
                <User className="w-4 h-4 text-[#8B8B8B]" /> My Profile
              </button>

              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  navigate('/settings');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#4A4A4A] hover:bg-[#FAFAFA] transition-colors"
              >
                <Settings className="w-4 h-4 text-[#8B8B8B]" /> Settings
              </button>

              <div className="h-px bg-gray-100 my-2 mx-2" />

              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold text-red-500 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
