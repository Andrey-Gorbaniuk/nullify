import React, { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  RefreshCcw,
  ScanLine,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../App';
import { Button } from '../components/Button';
import { Seo } from '../components/Seo';
import { checkPasswordRisk, mockUpload } from '../services/api';
import { PasswordRiskResult, ProcessState } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const Home: React.FC = () => {
  const { isLoggedIn } = useAuth();
  const [processState, setProcessState] = useState<ProcessState>(ProcessState.IDLE);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [sliderValue, setSliderValue] = useState(50);
  const [passwordSample, setPasswordSample] = useState('');
  const [riskResult, setRiskResult] = useState<PasswordRiskResult | null>(null);
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskError, setRiskError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const processFile = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setOriginalImage(objectUrl);
    setProcessState(ProcessState.UPLOADING);

    try {
      const resultPath = await mockUpload(file);
      const fullImageUrl = resultPath.startsWith('http') ? resultPath : `${API_URL}${resultPath}`;
      setProcessedImage(fullImageUrl);
      setProcessState(ProcessState.COMPLETE);
    } catch (error) {
      console.error('Upload failed', error);
      setProcessState(ProcessState.IDLE);
      alert('Error uploading image. Check console for details.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files?.[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, []);

  const reset = () => {
    setOriginalImage(null);
    setProcessedImage(null);
    setProcessState(ProcessState.IDLE);
    setSliderValue(50);
  };

  const handleDownload = async () => {
    if (!processedImage) return;

    try {
      const response = await fetch(processedImage);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = processedImage.split('/').pop() || 'nullified-image.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Download failed', error);
      window.open(processedImage, '_blank');
    }
  };

  const handlePasswordRiskCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordSample) return;

    setRiskLoading(true);
    setRiskError('');
    setRiskResult(null);

    try {
      const result = await checkPasswordRisk(passwordSample);
      setRiskResult(result);
      setPasswordSample('');
    } catch (error) {
      console.error('Password risk check failed', error);
      setRiskError('Privacy signal is temporarily unavailable.');
    } finally {
      setRiskLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Seo
        title="Nullify - Instant AI Privacy for Photos"
        description="Upload a photo and automatically obscure sensitive visual data with Nullify."
        canonicalPath="/"
      />

      <section className="flex-grow flex flex-col items-center justify-center px-4 py-16 md:py-24 max-w-5xl mx-auto w-full text-center space-y-12">
        {processState === ProcessState.IDLE && (
          <div className="space-y-6 max-w-3xl">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-teal-400">
              Instant Privacy for Your Digital Life
            </h1>
            <p className="text-lg md:text-xl text-gray-300 leading-relaxed">
              Nullify uses AI to automatically detect and obscure faces, license
              plates, and other sensitive data in your photos.
            </p>
          </div>
        )}

        <div className="w-full max-w-2xl bg-navy-800/50 rounded-xl p-1 md:p-2 border border-white/10 shadow-2xl relative overflow-hidden">
          {processState === ProcessState.IDLE && (
            <div
              className="border-2 border-dashed border-gray-600 rounded-lg p-12 md:p-20 flex flex-col items-center justify-center space-y-6 cursor-pointer hover:border-teal-400 hover:bg-navy-800 transition-all group"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
            >
              <div className="w-16 h-16 rounded-full bg-navy-900 border border-gray-600 flex items-center justify-center group-hover:border-teal-400 transition-colors">
                <Upload className="w-8 h-8 text-gray-400 group-hover:text-teal-400" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-xl font-medium text-white group-hover:text-teal-400">
                  [null]ify your photos!
                </h3>
                <p className="text-gray-400">Drag and drop your photos or click and upload them</p>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                aria-label="Upload photo"
                accept="image/*"
                onChange={handleFileChange}
              />
            </div>
          )}

          {processState === ProcessState.UPLOADING && (
            <div className="h-96 flex flex-col items-center justify-center space-y-8 bg-navy-900 rounded-lg">
              <div className="relative w-24 h-24">
                <div className="absolute inset-0 border-4 border-teal-400/30 rounded-full animate-pulse" />
                <div className="absolute inset-0 border-t-4 border-teal-400 rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <ScanLine className="w-10 h-10 text-teal-400 animate-pulse" />
                </div>
              </div>
              <p className="text-xl font-medium text-teal-400 animate-pulse">
                Detecting Sensitive Data...
              </p>
            </div>
          )}

          {processState === ProcessState.COMPLETE && originalImage && processedImage && (
            <div className="flex flex-col bg-navy-900 rounded-lg overflow-hidden">
              <div className="relative h-64 md:h-96 w-full select-none group">
                <img src={originalImage} alt="Original" className="absolute inset-0 w-full h-full object-cover" />
                <div
                  className="absolute inset-0 w-full h-full overflow-hidden"
                  style={{ clipPath: `inset(0 0 0 ${sliderValue}%)` }}
                >
                  <img
                    src={processedImage}
                    alt="Processed"
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ width: '100%', height: '100%', maxWidth: 'none' }}
                  />
                  <div className="absolute top-4 right-4 bg-teal-400 text-navy-900 px-2 py-1 text-xs font-bold rounded shadow-lg uppercase">
                    Nullified
                  </div>
                </div>

                <div className="absolute top-4 left-4 bg-navy-800 text-white px-2 py-1 text-xs font-bold rounded shadow-lg uppercase border border-white/20">
                  Original
                </div>

                <div
                  className="absolute inset-y-0 w-1 bg-teal-400 cursor-ew-resize hover:shadow-[0_0_15px_rgba(45,212,191,0.8)] transition-shadow"
                  style={{ left: `${sliderValue}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-teal-400 rounded-full shadow-lg flex items-center justify-center border-4 border-navy-900">
                    <div className="flex gap-0.5">
                      <div className="w-0.5 h-3 bg-navy-900 rounded-full" />
                      <div className="w-0.5 h-3 bg-navy-900 rounded-full" />
                    </div>
                  </div>
                </div>

                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderValue}
                  onChange={(e) => setSliderValue(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>

              <div className="p-6 md:p-8 flex flex-col md:flex-row items-center justify-center gap-4 bg-navy-800">
                <div className="w-full md:w-auto">
                  <label className="block text-center text-xs text-gray-500 mb-2 md:hidden">
                    Slide to compare
                  </label>
                  <input
                    type="range"
                    className="w-full md:hidden mb-4 accent-teal-400"
                    value={sliderValue}
                    onChange={(e) => setSliderValue(Number(e.target.value))}
                  />
                </div>

                <Button onClick={handleDownload} className="w-full md:w-auto shadow-[0_0_20px_rgba(45,212,191,0.2)]">
                  <Download className="w-4 h-4" />
                  Download
                </Button>
                <Button variant="secondary" onClick={reset} className="w-full md:w-auto">
                  <RefreshCcw className="w-4 h-4" />
                  New photo
                </Button>
              </div>
            </div>
          )}
        </div>

        {processState === ProcessState.IDLE && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 pt-12 w-full">
            <div className="flex flex-col items-center space-y-4">
              <div className="p-4 rounded-2xl bg-navy-800 border border-white/5">
                <Upload className="w-8 h-8 text-teal-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Upload</h3>
              <p className="text-gray-400 text-sm max-w-xs">Drag and drop your photo into the editor.</p>
            </div>

            <div className="flex flex-col items-center space-y-4">
              <div className="p-4 rounded-2xl bg-navy-800 border border-white/5">
                <Eye className="w-8 h-8 text-teal-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Detect</h3>
              <p className="text-gray-400 text-sm max-w-xs">Our AI automatically finds all sensitive data.</p>
            </div>

            <div className="flex flex-col items-center space-y-4">
              <div className="p-4 rounded-2xl bg-navy-800 border border-white/5">
                <Download className="w-8 h-8 text-teal-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Download</h3>
              <p className="text-gray-400 text-sm max-w-xs">Get your secure and privacy-protected file instantly.</p>
            </div>
          </div>
        )}

        {processState === ProcessState.IDLE && !isLoggedIn && (
          <div className="pt-8">
            <Button variant="primary" className="text-lg px-8 py-4" onClick={() => navigate('/auth?mode=register')}>
              Try out for free!
            </Button>
          </div>
        )}

        {processState === ProcessState.IDLE && (
          <section className="w-full max-w-2xl bg-navy-800 border border-white/10 rounded-lg p-6 text-left space-y-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-6 h-6 text-teal-400 mt-1 shrink-0" />
              <div>
                <h2 className="text-xl font-bold text-white">Privacy signal check</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Check whether a password appears in known breach datasets. Nullify sends only a k-anonymous SHA-1 prefix to the external provider.
                </p>
              </div>
            </div>

            <form onSubmit={handlePasswordRiskCheck} className="flex flex-col md:flex-row gap-3">
              <input
                type="password"
                value={passwordSample}
                onChange={(e) => setPasswordSample(e.target.value)}
                placeholder="Password to check"
                className="flex-1 bg-navy-900 border border-gray-700 text-white rounded px-4 py-3 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-colors placeholder-gray-500"
                aria-label="Password to check"
              />
              <Button type="submit" disabled={riskLoading || !passwordSample} className="md:w-auto">
                {riskLoading ? 'Checking...' : 'Check'}
              </Button>
            </form>

            {riskResult && (
              <div className={`rounded-lg border p-4 ${riskResult.is_exposed ? 'border-red-500/50 bg-red-900/20' : 'border-teal-400/50 bg-teal-900/10'}`}>
                <div className="flex items-center gap-2 font-bold">
                  {riskResult.is_exposed ? (
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-teal-400" />
                  )}
                  <span>{riskResult.is_exposed ? 'Exposure found' : 'No exposure found'}</span>
                </div>
                <p className="text-sm text-gray-300 mt-2">
                  {riskResult.is_exposed
                    ? `This password hash appears ${riskResult.exposed_count.toLocaleString()} times in known breach data.`
                    : 'This password hash was not found in the provider response.'}
                </p>
                <p className="text-xs text-gray-500 mt-2">
                  Provider: {riskResult.provider}. Checked prefix: {riskResult.checked_prefix}.
                </p>
              </div>
            )}

            {riskError && (
              <div className="rounded-lg border border-yellow-500/50 bg-yellow-900/20 p-4 text-sm text-yellow-100">
                {riskError}
              </div>
            )}
          </section>
        )}
      </section>
    </div>
  );
};
