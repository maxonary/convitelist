import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AxiosError } from 'axios';
import { isAxiosError } from '../utils/isAxiosError';
import { isValidUsername } from '../utils/isValidUsername';
import { bedrockJoinUrl, defaultServerConnection, javaServerAddress, ServerConnection } from '../utils/serverConnection';
import { api, apiStatus } from '../api';
import '../styles/Minecraft.css';
import TitleImage from './TitleImage';
import SplashText from './SplashText';

const Home = () => {
  const [username, setUsername] = useState("");
  const [gameType, setGameType] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [serverStatus, setServerStatus] = useState("Checking server status…");
  const [wakeError, setWakeError] = useState("");
  const [wakePending, setWakePending] = useState(false);
  const wakeUntil = useRef(0);
  const navigate = useNavigate();
  const [connection, setConnection] = useState(defaultServerConnection);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      api.get<ServerConnection | null>('/api/server-connection', { signal: controller.signal, timeout: 6000 })
        .then(({ data }) => { if (!controller.signal.aborted) setConnection(data ?? defaultServerConnection()); })
        .catch(() => {});
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    setSuccessMessage("");  // reset the success message
  };

  const toggleGameType = () => {
    setGameType(prevGameType => prevGameType === "" || prevGameType === "Bedrock Edition" ? "Java Edition" : "Bedrock Edition");
    setSuccessMessage("");  // reset the success message
  }

  const handleAxiosError = (error: AxiosError) => {
    if (error.response) {
      const responseData = error.response.data as { message: string };
      setErrorMessage(responseData.message);
    } else if (error.request) {
      setErrorMessage('Unable to make request to backend');
    } else {
      setErrorMessage(error.message);
    }
  };

  const createUser = async () => {
    if (username === "") {
      setErrorMessage("Please enter a username");
      return;
    } else if (!isValidUsername(username, gameType)) {
      setErrorMessage("Pleaser enter a valid username");
      return;
    } else if (gameType === "") {
      setErrorMessage("Please select a game type");
      return;
    }

    try {
      await api.post('/api/user', { minecraftUsername: username, gameType: gameType });

      setErrorMessage("");
      setUsername("");
      setGameType("");
      setSuccessMessage("Success");
  
    } catch (error) {
      setSuccessMessage("");
      if (isAxiosError(error)) {
        if (error.response) {
          handleAxiosError(error);
        }
      }
    }
  };

  useEffect(() => {
    document.title = `Add to Whitelist - ${window.location.host}`;
    const controller = new AbortController();
    let refreshTimer: ReturnType<typeof setTimeout>;
    let fetching = false;
    const options = { signal: controller.signal, timeout: 6000 };

    const refresh = async () => {
      if (fetching || controller.signal.aborted) return;
      clearTimeout(refreshTimer);
      fetching = true;
      try {
        const response = await api.get('/api/status', options).catch(error => {
          if (!process.env.REACT_APP_STATUS_API_URL || controller.signal.aborted) throw error;
          return apiStatus.get('/status', options);
        });
        if (controller.signal.aborted) return;
        const status = response.data.status;
        if (status === 'Running') wakeUntil.current = 0;
        setServerStatus(status === 'Sleeping' && Date.now() < wakeUntil.current ? 'Starting' : status);
      } catch {
        if (!controller.signal.aborted) setServerStatus("Status service unavailable");
      } finally {
        fetching = false;
        if (!controller.signal.aborted) refreshTimer = setTimeout(refresh, 3000);
      }
    };
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      clearTimeout(refreshTimer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const startClick = async () => {
    if (serverStatus !== 'Sleeping' || wakePending) return;
    setWakePending(true);
    setWakeError("");
    wakeUntil.current = Date.now() + 20000;
    try {
      const response = await api.post('/api/status/wakeup', {}, { timeout: 12000 });
      setServerStatus(response.data.status === 'Running' ? 'Running' : 'Starting');
    } catch {
      wakeUntil.current = 0;
      setWakeError("Couldn't wake the server. Try again once its status refreshes.");
    } finally {
      setWakePending(false);
    }
  };

  const getTexts = (status: string) => {
      let emoji = '❌'
      let buttonText = status;
      switch (status) {
          case 'Running':
              emoji = '🟩'
              buttonText = 'Server is running'
              break;
          case 'Sleeping':
              emoji = '🟥'
              buttonText = "Wake Up Server"
              break;
          case 'Starting':
              emoji = '🟧'
              buttonText = '...Waiting...'
              break;
      }
      return { emoji, buttonText };
  };

  const serverStatusLink = process.env.REACT_APP_SERVER_STATUS_URL;

  const javaAddress = javaServerAddress(connection);

  const copyJavaAddress = async () => {
    try {
      await navigator.clipboard.writeText(javaAddress);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="container home-page">
      <TitleImage src="/whitelist.png" alt="Whitelist" />
      <SplashText />
      <div className="home-menu">
        <div className="item">
          <input
            type="text"
            className="title blinking"
            aria-label="Minecraft username"
            placeholder="Enter Minecraft Username"
            value={username}
            onChange={handleInputChange}
          />
        </div>
        <button className="item title" onClick={toggleGameType}>
          {gameType || 'Select Game Type'}
        </button>
        <button className="item title" onClick={createUser}>
          {successMessage ? <span className="success-message">{successMessage}</span>
            : errorMessage ? <span className="error-message">{errorMessage}</span>
              : 'Submit to Whitelist'}
        </button>

        <div className="home-actions">
          <button className="item title" onClick={startClick}
            disabled={wakePending || serverStatus !== 'Sleeping'}>
            {wakePending ? 'Sending wake-up request…' : getTexts(serverStatus).buttonText}
          </button>
          <button className="item title" onClick={() => navigate('/admin/login')}>Admin Login</button>
        </div>
        {wakeError && <p className="home-alert" role="alert">{wakeError}</p>}

        <div className="home-actions home-join">
          <div className="home-join-option">
            <a className="item title" href={bedrockJoinUrl(connection)}>Join in Bedrock</a>
            <code>{connection.address}:{connection.bedrockPort}</code>
          </div>
          <div className="home-join-option">
            <button type="button" className="item title" onClick={copyJavaAddress}>
              {copied ? 'Java address copied' : 'Copy Java address'}
            </button>
            <code>{javaAddress}</code>
          </div>
        </div>
        {serverStatusLink && <a className="standard-text" href={serverStatusLink}>Server status</a>}
      </div>
    </main>
  );
}

export default Home;
