import React, { useEffect } from 'react';
import { fetchDetection } from '../api';

/**
 * AnomalyGauge
 * Headless analytics synchronization component for Isolation Forest detection.
 * Fetches real-time risk index, decision score, and status, lifting state to App.jsx.
 */
export default function AnomalyGauge({ segmentId, onDetectionResult }) {
  useEffect(() => {
    let isMounted = true;
    fetchDetection(segmentId)
      .then(res => {
        if (isMounted && onDetectionResult) {
          onDetectionResult(res);
        }
      })
      .catch(err => {
        console.error('[AnomalyGauge] Detection pipeline query failed:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [segmentId, onDetectionResult]);

  return null;
}
