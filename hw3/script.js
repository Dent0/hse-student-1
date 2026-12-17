window.onload = function () {
  const mapElement = document.querySelector("#campus-map");
  const mapStatus = document.querySelector("#map-status");

  function showMapUnavailable() {
    mapStatus.hidden = false;
    mapStatus.textContent = "Не удалось загрузить подложку карты. Адрес указан выше.";
  }

  if (mapElement) {
    try {
      const campus = [37.633428, 55.761553];
      const map = new maplibregl.Map({
        container: mapElement,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: campus,
        zoom: 15.5,
        bearing: 0,
        pitch: 0,
        scrollZoom: false
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
      new maplibregl.Marker({ color: "#17365d" }).setLngLat(campus).addTo(map);
      map.on("error", showMapUnavailable);
      map.on("idle", () => { if (map.loaded()) mapStatus.hidden = true; });
    } catch {
      showMapUnavailable();
    }
  }

  const feedback = document.querySelector("#feedback-form");
  if (feedback) {
    feedback.addEventListener("submit", (event) => {
      event.preventDefault();
      document.querySelector("#result").textContent = "Поля заполнены. Похоже это страничку делал гений!";
    });
    feedback.querySelector("button").disabled = false;
  }

  const chat = document.querySelector("#chat-form");
  if (!chat) return;

  const log = document.querySelector("#chat-log");
  const input = document.querySelector("#chat-message");
  const recordButton = document.querySelector("#record-voice");
  const stopButton = document.querySelector("#stop-voice");
  const voiceStatus = document.querySelector("#voice-status");
  const topics = [
    {
      keywords: /привет|здравствуй|добрый день/u,
      replies: ["Привет! О чём хочешь узнать?", "Привет! Можешь спросить об учёбе или о кампусе."]
    },
    {
      keywords: /учеб|учусь|учишь|курс|математик|лекци/u,
      replies: ["Я учусь на 4-м курсе прикладной математики.", "На практических занятиях мы применяем математические методы к задачам."]
    },
    {
      keywords: /карт|адрес|кампус|корпус|мясницк|вшэ/u,
      replies: ["Карта ВШЭ есть на главной странице.", "Метка на карте показывает здание ВШЭ на Мясницкой улице, 20."]
    },
    {
      keywords: /проект|сайт/u,
      replies: ["Этот сайт я сделал как учебный проект.", "На сайте можно посмотреть карту и попробовать учебный чат."]
    }
  ];
  let recorder;

  function appendMessage(fromUser, text, audioUrl) {
    const message = document.createElement("p");
    message.className = fromUser ? "chat-message is-user" : "chat-message";
    const author = document.createElement("strong");
    author.textContent = fromUser ? "Вы: " : "Данила (автоответ): ";
    message.append(author, text);
    if (audioUrl) {
      const player = document.createElement("audio");
      player.controls = true;
      player.src = audioUrl;
      player.setAttribute("aria-label", "Ваше голосовое сообщение");
      message.append(player);
    }
    log.append(message);
    log.scrollTop = log.scrollHeight;
  }

  chat.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    appendMessage(true, text);
    input.value = "";
    const normalized = text.toLowerCase().replaceAll("ё", "е");
    const replies = topics.filter(({ keywords }) => keywords.test(normalized))
      .flatMap(({ replies }) => replies);
    const reply = replies.length
      ? replies[Math.floor(Math.random() * replies.length)]
      : "Можешь спросить меня об учёбе, кампусе или сайте.";
    appendMessage(false, reply);
    input.focus();
  });
  chat.querySelector('button[type="submit"]').disabled = false;
  appendMessage(false, "Привет! Спроси меня об учёбе, кампусе или сайте.");

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    voiceStatus.textContent = "Запись голоса недоступна в этом браузере или по этому адресу.";
    return;
  }

  recordButton.disabled = false;
  recordButton.addEventListener("click", async () => {
    recordButton.disabled = true;
    voiceStatus.textContent = "Ожидаю разрешения на запись.";
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = new MediaRecorder(stream);
      const chunks = [];
      let failed = false;

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener("error", () => { failed = true; });
      recorder.addEventListener("stop", () => {
        stream.getTracks().forEach((track) => track.stop());
        recordButton.disabled = false;
        stopButton.disabled = true;
        if (failed || !chunks.length) {
          voiceStatus.textContent = "Не удалось записать голосовое сообщение.";
          return;
        }
        const audio = new Blob(chunks, { type: recorder.mimeType || chunks[0].type });
        appendMessage(true, "Голосовое сообщение", URL.createObjectURL(audio));
        voiceStatus.textContent = "Запись добавлена в чат.";
      });
      recorder.start();
      stopButton.disabled = false;
      voiceStatus.textContent = "Идёт запись. Нажмите «Остановить и отправить», когда закончите.";
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      recordButton.disabled = false;
      voiceStatus.textContent = error.name === "NotAllowedError"
        ? "Разрешите доступ к микрофону, чтобы записать сообщение."
        : "Микрофон недоступен. Проверьте подключение и попробуйте снова.";
    }
  });

  stopButton.addEventListener("click", () => {
    stopButton.disabled = true;
    if (recorder?.state === "recording") recorder.stop();
  });
};
