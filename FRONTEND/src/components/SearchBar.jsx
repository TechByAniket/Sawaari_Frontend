import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';

const SearchBar = ({ onSearch }) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    const selected = suggestions && suggestions.length > 0 ? suggestions[0].route_no : q;
    if (selected) {
      onSearch?.(selected);
      navigate(`/routes/${encodeURIComponent(selected)}`);
      setOpen(false);
    }
  };

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/buses/search?query=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('Failed to fetch');
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSuggestions([]);
          setOpen(false);
        }
      }
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(t);
    };
  }, [query]);

  const handleSelect = (item) => {
    const value = item?.route_no || '';
    setQuery(value);
    onSearch?.(value);
    navigate(`/routes/${encodeURIComponent(value)}`);
    setOpen(false);
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center space-x-2">
      <div className="relative flex-1">
        <div className="flex items-center bg-white rounded-xl shadow ring-1 ring-gray-200 focus-within:ring-2 focus-within:ring-blue-500 transition">
          <Search className="w-5 h-5 text-gray-400 ml-3" />
          <input
            type="text"
            placeholder="Enter route number or destination..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions.length && setOpen(true)}
            className="w-full px-3 py-3 rounded-xl outline-none text-gray-800 placeholder:text-gray-400"
          />
        </div>
        {open && suggestions.length > 0 && (
          <div className="absolute z-20 mt-2 w-full bg-white rounded-xl shadow-lg ring-1 ring-gray-200 max-h-80 overflow-auto">
            <ul className="divide-y divide-gray-100">
              {suggestions.map((item, idx) => (
                <li
                  key={`${item.route_no}-${idx}`}
                  className="p-3 hover:bg-gray-50 cursor-pointer"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(item)}
                >
                  <div className="text-sm font-semibold text-gray-900">{item.route_no}</div>
                  <div className="text-xs text-gray-600">{`${item.destination} - ${item.source}`}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <button
        type="submit"
        className="px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold shadow hover:opacity-95"
      >
        Search
      </button>
      <button
        type="button"
        className="p-3 rounded-xl bg-white shadow ring-1 ring-gray-200 text-gray-700 hover:bg-gray-50"
        title="Filters"
      >
        <SlidersHorizontal className="w-5 h-5" />
      </button>
    </form>
  );
};

export default SearchBar;
