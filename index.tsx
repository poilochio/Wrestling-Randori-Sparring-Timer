import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

const MATCH_SCHEDULES = {
  3: {
    duration: 180, // 3 minutes
    rounds: [
      { minute: 3, matchups: [{ pair: '1 vs 2', resting: '3' }] },
      { minute: 2, matchups: [{ pair: '1 vs 3', resting: '2' }] },
      { minute: 1, matchups: [{ pair: '2 vs 3', resting: '1' }] },
    ]
  },
  4: {
    duration: 360, // 6 minutes for full round-robin
    rounds: [
      { minute: 6, matchups: [{ pair: '1 vs 2', resting: '3, 4' }] },
      { minute: 5, matchups: [{ pair: '1 vs 3', resting: '2, 4' }] },
      { minute: 4, matchups: [{ pair: '1 vs 4', resting: '2, 3' }] },
      { minute: 3, matchups: [{ pair: '2 vs 3', resting: '1, 4' }] },
      { minute: 2, matchups: [{ pair: '2 vs 4', resting: '1, 3' }] },
      { minute: 1, matchups: [{ pair: '3 vs 4', resting: '1, 2' }] },
    ]
  }
};

type GroupSize = 3 | 4;

interface TimerProps {
  groupSize: GroupSize;
}

const Timer: React.FC<TimerProps> = ({ groupSize }) => {
  const [timeRemaining, setTimeRemaining] = useState(MATCH_SCHEDULES[groupSize].duration);
  const [isActive, setIsActive] = useState(false);
  const [completedMatchups, setCompletedMatchups] = useState<string[]>([]);
  
  const audioContext = useMemo(() => {
    if (typeof window !== 'undefined') {
        return new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return null;
  }, []);

  const playSound = useCallback(() => {
    if (!audioContext) return;
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    gainNode.gain.setValueAtTime(1, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  }, [audioContext]);

  useEffect(() => {
    let interval: number | null = null;

    if (isActive) {
      interval = window.setInterval(() => {
        setTimeRemaining(time => {
          const newTime = time - 1;

          // A round is completed when the time crosses a minute mark
          if (time > 0 && newTime % 60 === 0) {
            const completedMinute = Math.ceil(time / 60);
            const round = MATCH_SCHEDULES[groupSize].rounds.find(r => r.minute === completedMinute);
            if (round) {
              const completedPairs = round.matchups.map(m => m.pair);
              setCompletedMatchups(prev => [...prev, ...completedPairs]);
            }
          }

          if (newTime > 0) {
            // Play sound at the end of each minute
            if (newTime % 60 === 0) {
              playSound();
            }
            return newTime;
          } else {
            // Final round
            playSound();
            setIsActive(false);
            return 0;
          }
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive, playSound, groupSize]);

  const handleStartResume = () => {
    if (timeRemaining > 0) {
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
        if (timeRemaining === MATCH_SCHEDULES[groupSize].duration) {
            playSound();
        }
        setIsActive(true);
    }
  };

  const handlePause = () => {
    setIsActive(false);
  };

  const handleReset = () => {
    setIsActive(false);
    setTimeRemaining(MATCH_SCHEDULES[groupSize].duration);
    setCompletedMatchups([]);
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getCurrentMatchups = () => {
    if (!isActive && timeRemaining === MATCH_SCHEDULES[groupSize].duration) {
        return <div className="matchup-pairs"><span>Ready</span></div>;
    }
    if (timeRemaining === 0) {
      return <div className="matchup-pairs"><span>Done!</span></div>;
    }

    const currentMinute = Math.ceil(timeRemaining / 60);
    const round = MATCH_SCHEDULES[groupSize].rounds.find(r => r.minute === currentMinute);
    
    if (!round) return <div className="matchup-pairs"><span>&nbsp;</span></div>;

    return (
      <div className="matchup-pairs">
        {round.matchups.map((match, index) => (
          <div key={index}>
            <span>{match.pair}</span>
            {match.resting && <small className="resting-wrestler">({match.resting} Rests)</small>}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="timer-card">
      <h2>{groupSize}-Man Group</h2>
      
      <div className="timer-display" aria-live="polite" aria-label={`Time remaining for ${groupSize}-man group: ${formatTime(timeRemaining)}`}>
        {formatTime(timeRemaining)}
      </div>

      <div className="matchups" aria-live="polite">
        <div className="matchup-title">Current Matchup</div>
        <div>{getCurrentMatchups()}</div>
      </div>

      <div className="completed-matchups">
        <h3>Match History</h3>
        {completedMatchups.length > 0 ? (
          <ul>
            {completedMatchups.map((pair, index) => (
              <li key={index}>{pair}</li>
            ))}
          </ul>
        ) : (
          <p>No matches completed yet.</p>
        )}
      </div>

      <div className="controls">
        {!isActive && timeRemaining > 0 ? (
          <button className="btn btn-large btn-start" onClick={handleStartResume} aria-label={`Start or resume ${groupSize}-man timer`}>
            {timeRemaining === MATCH_SCHEDULES[groupSize].duration ? 'Start' : 'Resume'}
          </button>
        ) : null}

        {isActive ? (
          <button className="btn btn-large btn-pause" onClick={handlePause} aria-label={`Pause ${groupSize}-man timer`}>
            Pause
          </button>
        ) : null}

        <button className="btn btn-large btn-reset" onClick={handleReset} aria-label={`Reset ${groupSize}-man timer`}>
          Reset
        </button>
      </div>
    </div>
  );
};

const GroupCalculator: React.FC = () => {
  const [numWrestlers, setNumWrestlers] = useState<string>('');
  const [result, setResult] = useState<string | null>(null);

  const calculateGroups = () => {
    const totalWrestlers = parseInt(numWrestlers, 10);
    if (isNaN(totalWrestlers) || totalWrestlers < 3) {
      setResult('Please enter a valid number of wrestlers (at least 3).');
      return;
    }

    let bestCombination = {
      fourMan: 0,
      threeMan: 0,
      leftover: totalWrestlers,
    };

    // Iterate through all possible numbers of 4-man groups
    const maxFourManGroups = Math.floor(totalWrestlers / 4);
    for (let i = 0; i <= maxFourManGroups; i++) {
        const remaining = totalWrestlers - (i * 4);
        const threeManGroups = Math.floor(remaining / 3);
        const leftover = remaining % 3;

        // Prioritize combinations with fewer leftovers.
        // If leftovers are equal, prioritize the one with more 3-man groups.
        if (leftover < bestCombination.leftover) {
            bestCombination = {
                fourMan: i,
                threeMan: threeManGroups,
                leftover: leftover,
            };
        } else if (leftover === bestCombination.leftover) {
            if (threeManGroups > bestCombination.threeMan) {
                bestCombination = {
                    fourMan: i,
                    threeMan: threeManGroups,
                    leftover: leftover,
                };
            }
        }
    }
    
    let resultString = `Optimal combination: `;
    resultString += `${bestCombination.threeMan} three-man group(s) and `;
    resultString += `${bestCombination.fourMan} four-man group(s).`;
    if (bestCombination.leftover > 0) {
      resultString += ` ${bestCombination.leftover} wrestler(s) left over.`;
    }

    setResult(resultString);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNumWrestlers(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      calculateGroups();
    }
  };

  return (
    <div className="group-calculator">
      <h2>Sparring Group Optimizer</h2>
      <div className="calculator-controls">
        <input
          type="number"
          value={numWrestlers}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Enter total wrestlers"
          aria-label="Number of wrestlers"
          className="calculator-input"
          min="0"
        />
        <button onClick={calculateGroups} className="btn btn-calculate">Calculate</button>
      </div>
      {result && <p className="calculator-result" aria-live="polite">{result}</p>}
    </div>
  );
}

const App: React.FC = () => {
  return (
    <div className="app-container" role="main">
      <h1>Wrestling Sparring Timer</h1>
      <GroupCalculator />
      <div className="timers-wrapper">
        <Timer groupSize={3} />
        <Timer groupSize={4} />
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}
