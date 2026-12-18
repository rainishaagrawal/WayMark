import React, { useRef, useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, Edit2, Check, User, MapPin } from "lucide-react";

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export default function TravelJourneyBanner({
  user,
  completedTrips,
  trips,
  isEditing,
  setIsEditing,
  handleSave,
  saving,
  fileInputRef,
  handleAvatarChange,
  uploadingAvatar,
}) {
  const bannerRef = useRef(null);
  const constraintsRef = useRef(null);
  const [bounds, setBounds] = useState({ width: 800, height: 320 });

  const [positions, setPositions] = useState(() => {
    try {
      const saved = localStorage.getItem("sticker_positions_v2");
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  useEffect(() => {
    const el = constraintsRef.current || bannerRef.current;
    if (!el) return;

    const updateBounds = () => {
      setBounds({
        width: el.clientWidth || 800,
        height: el.clientHeight || 320,
      });
    };

    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(el);
    window.addEventListener("resize", updateBounds);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, []);

  const isMd = bounds.width >= 640;
  const stickerSize = isMd ? 112 : 80;
  const baseW = isMd ? 224 : 160;
  const baseH = isMd ? 160 : 120;

  const getClampedTripPos = useCallback(
    (id, idx) => {
      const maxX = Math.max(0, bounds.width - stickerSize);
      const maxY = Math.max(0, bounds.height - stickerSize - 16);
      const defaultX = clamp((idx * 80 + Math.min(240, maxX * 0.45)) % Math.max(1, maxX + 1), 0, maxX);
      const defaultY = clamp((idx % 2) * 56 + 24, 0, maxY);

      const saved = positions[id];
      if (!saved || typeof saved.x !== "number" || typeof saved.y !== "number") {
        return { x: defaultX, y: defaultY };
      }
      return {
        x: clamp(saved.x, 0, maxX),
        y: clamp(saved.y, 0, maxY),
      };
    },
    [bounds.width, bounds.height, stickerSize, positions]
  );

  const getClampedBasePos = useCallback(() => {
    const minX = -Math.max(0, bounds.width - baseW);
    const minY = -Math.max(0, bounds.height - baseH);
    const saved = positions["base"];
    if (!saved || typeof saved.x !== "number" || typeof saved.y !== "number") {
      return { x: 0, y: 0 };
    }
    return {
      x: clamp(saved.x, minX, 0),
      y: clamp(saved.y, minY, 0),
    };
  }, [bounds.width, bounds.height, baseW, baseH, positions]);

  const handleTripDragEnd = (id, idx, info) => {
    const current = getClampedTripPos(id, idx);
    const maxX = Math.max(0, bounds.width - stickerSize);
    const maxY = Math.max(0, bounds.height - stickerSize - 16);
    const nextPos = {
      x: clamp(current.x + info.offset.x, 0, maxX),
      y: clamp(current.y + info.offset.y, 0, maxY),
    };
    setPositions((prev) => {
      const next = { ...prev, [id]: nextPos };
      localStorage.setItem("sticker_positions_v2", JSON.stringify(next));
      return next;
    });
  };

  const handleBaseDragEnd = (info) => {
    const current = getClampedBasePos();
    const minX = -Math.max(0, bounds.width - baseW);
    const minY = -Math.max(0, bounds.height - baseH);
    const nextPos = {
      x: clamp(current.x + info.offset.x, minX, 0),
      y: clamp(current.y + info.offset.y, minY, 0),
    };
    setPositions((prev) => {
      const next = { ...prev, base: nextPos };
      localStorage.setItem("sticker_positions_v2", JSON.stringify(next));
      return next;
    });
  };

  const basePos = getClampedBasePos();

  return (
    <div
      ref={bannerRef}
      className="relative h-80 md:h-96 rounded-[32px] overflow-hidden shadow-sm flex items-end p-6 md:p-10 border border-[#E5E5E7]/50 bg-cover bg-center"
      style={{ backgroundImage: "url('/world-map-bg.jpg')" }}
    >
      {/* Safe Zone for Dragging strictly inside the border */}
      <div ref={constraintsRef} className="absolute inset-4 md:inset-6 pointer-events-none z-0" />

      {/* Background Stickers Area */}
      <div className="absolute inset-4 md:inset-6 pointer-events-none overflow-hidden">
        {/* Base Sticker - Always visible and draggable within bounds */}
        <motion.img
          src="/profile-sticker.png"
          alt="Vintage Travel Elements"
          drag
          dragMomentum={false}
          dragElastic={0}
          dragConstraints={constraintsRef}
          onDragEnd={(_, info) => handleBaseDragEnd(info)}
          initial={basePos}
          animate={basePos}
          whileDrag={{ scale: 1.05, zIndex: 100 }}
          className="absolute bottom-0 right-0 w-40 md:w-56 h-auto object-contain opacity-95 mix-blend-multiply pointer-events-auto cursor-grab active:cursor-grabbing z-0"
        />

        {/* Dynamic stickers canvas */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <AnimatePresence>
            {completedTrips.map((trip, idx) => {
              if (!trip.stickerUrl) return null;

              const rotate = idx % 3 === 0 ? -6 : idx % 3 === 1 ? 8 : -3;
              const zIndex = idx + 1;
              const pos = getClampedTripPos(trip._id, idx);

              return (
                <motion.div
                  key={trip._id}
                  initial={{ opacity: 0, scale: 0.5, rotate, x: pos.x, y: pos.y }}
                  animate={{ opacity: 0.95, scale: 1, rotate, x: pos.x, y: pos.y }}
                  transition={{ duration: 0.4, type: "spring" }}
                  drag
                  dragMomentum={false}
                  dragElastic={0}
                  dragConstraints={constraintsRef}
                  onDragEnd={(_, info) => handleTripDragEnd(trip._id, idx, info)}
                  whileDrag={{ scale: 1.1, zIndex: 100 }}
                  className="absolute top-0 left-0 hover:z-50 pointer-events-auto cursor-grab active:cursor-grabbing"
                  style={{ zIndex }}
                >
                  <img
                    src={trip.stickerUrl}
                    alt={trip.landmark || trip.destinationName}
                    className="w-20 md:w-28 h-auto object-contain drop-shadow-sm"
                  />
                  {/* Location Tag */}
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-white/95 px-2 py-0.5 rounded-full text-[9px] font-black text-[#2A2A2A] shadow-sm whitespace-nowrap tracking-tight uppercase">
                    {trip.destinationName}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      <div className="relative z-10 w-full flex flex-col md:flex-row items-start md:items-end justify-between gap-4 pointer-events-none">
        <div className="flex items-center gap-6">
          <div className="relative pointer-events-auto">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-24 rounded-[28px] border-4 border-amber-400 overflow-hidden bg-white flex items-center justify-center relative group shadow-xl z-20"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <User className="w-10 h-10 text-gray-300" />
              )}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                {uploadingAvatar ? <span className="text-[10px] text-white font-bold">...</span> : <Camera className="w-6 h-6 text-white" />}
              </div>
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
          </div>

          <div className="pb-2 pointer-events-auto">
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold text-[#2A2A2A] tracking-tight drop-shadow-sm">{user?.name}</h1>
              {completedTrips.length > 0 && (
                <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 shadow-sm">
                  {completedTrips.length} TRIPS COMPLETED
                </span>
              )}
            </div>
            <p className="text-sm text-[#5A5A5A] flex items-center gap-1.5 mt-2 font-medium">
              <MapPin className="w-4 h-4 text-amber-500" /> {trips.length} trips planned
            </p>
          </div>
        </div>

        <button
          onClick={() => (isEditing ? handleSave() : setIsEditing(true))}
          disabled={saving}
          className="bg-[#2A2A2A] hover:bg-black text-white font-semibold text-xs px-5 py-2.5 rounded-full transition-colors flex items-center gap-2 disabled:opacity-60 mb-2 shadow-lg z-20 pointer-events-auto"
        >
          {isEditing ? <Check className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
          <span>{saving ? "Saving..." : isEditing ? "Save Changes" : "Edit Passport"}</span>
        </button>
      </div>
    </div>
  );
}
