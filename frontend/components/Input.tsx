import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-medium text-gray-300 ml-1">{label}</label>}
      <input
        className={`bg-navy-800 border ${error ? 'border-red-500' : 'border-gray-700'} text-white rounded px-4 py-3 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-colors placeholder-gray-500 ${className}`}
        {...props}
      />
      {error && <span className="text-red-400 text-xs ml-1">{error}</span>}
    </div>
  );
};