/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ViolinTuner } from "./pages/ViolinTuner";
import { OtherInstruments } from "./pages/OtherInstruments";
import { Recorder } from "./pages/Recorder";
import { History } from "./pages/History";
import { Settings } from "./pages/Settings";
import { Splash } from "./components/Splash";

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 7000);
    return () => clearTimeout(timer);
  }, []);

  if (showSplash) {
    return <Splash />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<ViolinTuner />} />
          <Route path="other" element={<OtherInstruments />} />
          <Route path="recorder" element={<Recorder />} />
          <Route path="history" element={<History />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
