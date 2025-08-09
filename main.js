/**
 * メインアプリケーション制御
 * UI制御とイベントハンドリング
 */

class WaveOpticsApp {
  constructor() {
    this.engine = new WaveOpticsEngine();
    this.apertureCanvas = null;
    this.apertureCtx = null;
    this.screenCanvas = null;
    this.isDrawing = false;
    this.isErasing = false;
    this.brushSize = 10;
    this.brushOpacity = 1.0;
    this.calculating = false;

    // UI要素
    this.elements = {};
    this.presets = new Map();

    // リアルタイム計算制御
    this.realtimeEnabled = true;
    this.calculationThrottle = null;
    this.lastCalculationTime = 0;
    this.throttleDelay = 150; // ms

    // 計算履歴
    this.calculationHistory = [];
  }

  /**
   * アプリケーション初期化
   */
  async initialize() {
    try {
      await this.initializeElements();
      await this.setupCanvases();
      await this.initializeEngine();
      this.setupEventListeners();
      this.setupPresets();
      this.loadDefaultParameters();

      // 初期化完了後に初回計算をトリガー
      this.scheduleRealtimeCalculation();

      console.log("Wave Optics App initialized successfully");
      this.showMessage("システムが正常に初期化されました", "success");
    } catch (error) {
      console.error("Initialization failed:", error);
      this.showMessage(`初期化エラー: ${error.message}`, "error");
    }
  }

  /**
   * UI要素を初期化
   */
  async initializeElements() {
    const elementIds = [
      "light-source-type",
      "source-distance",
      "incident-angle-x",
      "incident-angle-y",
      "wavelength-mode",
      "wavelength",
      "wavelength-min",
      "wavelength-max",
      "wavelength-samples",
      "screen-distance",
      "aperture-size",
      "screen-size",
      "zero-padding",
      "brush-size",
      "brush-opacity",
      "brush-size-value",
      "brush-opacity-value",
      "clear-aperture",
      "preset-single-slit",
      "preset-double-slit",
      "preset-circular",
      "reset-params",
      "aperture-canvas",
      "screen-canvas",
      "calculation-status",
      "calculation-time",
      "fresnel-number",
      "diffraction-limit",
      "memory-usage",
      "point-source-params",
      "plane-source-params",
      "single-wavelength-params",
      "multi-wavelength-params",
      // 位置関係図の要素
      "source-marker",
      "aperture-marker", 
      "screen-marker",
      "source-distance-label",
      "screen-distance-label",
      "total-distance-label",
      // スライダー値表示要素
      "source-distance-value",
      "incident-angle-x-value",
      "incident-angle-y-value",
      "wavelength-value",
      "wavelength-min-value",
      "wavelength-max-value",
      "wavelength-samples-value",
      "screen-distance-value",
      "aperture-size-value",
      "screen-size-value",
      "realtime-indicator",
    ];

    for (const id of elementIds) {
      this.elements[id] = document.getElementById(id);
      if (!this.elements[id]) {
        throw new Error(`要素が見つかりません: ${id}`);
      }
    }
  }

  /**
   * キャンバスをセットアップ
   */
  async setupCanvases() {
    // アパーチャ描画キャンバス
    this.apertureCanvas = this.elements["aperture-canvas"];
    this.apertureCtx = this.apertureCanvas.getContext("2d");

    // スクリーン表示キャンバス
    this.screenCanvas = this.elements["screen-canvas"];

    // アパーチャキャンバスを黒で初期化
    this.clearAperture();

    // キャンバスサイズ調整
    this.resizeCanvases();
    window.addEventListener("resize", () => this.resizeCanvases());
  }

  /**
   * 波動光学エンジンを初期化
   */
  async initializeEngine() {
    await this.engine.initialize(this.screenCanvas);
  }

  /**
   * イベントリスナーをセットアップ
   */
  setupEventListeners() {
    // 光源タイプ変更
    this.elements["light-source-type"].addEventListener("change", (e) => {
      this.toggleLightSourceParams(e.target.value);
    });

    // 波長モード変更
    this.elements["wavelength-mode"].addEventListener("change", (e) => {
      this.toggleWavelengthParams(e.target.value);
    });

    // ブラシサイズ・透明度スライダー
    this.elements["brush-size"].addEventListener("input", (e) => {
      this.brushSize = parseInt(e.target.value);
      this.elements["brush-size-value"].textContent = this.brushSize;
    });

    this.elements["brush-opacity"].addEventListener("input", (e) => {
      this.brushOpacity = parseInt(e.target.value) / 100;
      this.elements["brush-opacity-value"].textContent = e.target.value;
    });

    // アパーチャ描画イベント
    this.setupApertureDrawing();

    // プリセットボタン
    this.elements["preset-single-slit"].addEventListener("click", () =>
      this.applyPreset("single-slit")
    );
    this.elements["preset-double-slit"].addEventListener("click", () =>
      this.applyPreset("double-slit")
    );
    this.elements["preset-circular"].addEventListener("click", () =>
      this.applyPreset("circular")
    );
    this.elements["clear-aperture"].addEventListener("click", () =>
      this.clearAperture()
    );

    // パラメータリセット
    this.elements["reset-params"].addEventListener("click", () =>
      this.resetParameters()
    );

    // パラメータ変更の監視 (リアルタイム更新用)
    this.setupParameterWatchers();
  }

  /**
   * アパーチャ描画イベントをセットアップ
   */
  setupApertureDrawing() {
    const canvas = this.apertureCanvas;

    // マウスイベント
    canvas.addEventListener("mousedown", (e) => this.startDrawing(e));
    canvas.addEventListener("mousemove", (e) => this.draw(e));
    canvas.addEventListener("mouseup", () => this.stopDrawing());
    canvas.addEventListener("mouseleave", () => this.stopDrawing());

    // コンテキストメニュー無効化 (右クリック描画のため)
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // タッチイベント (モバイル対応)
    canvas.addEventListener("touchstart", (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent("mousedown", {
        clientX: touch.clientX,
        clientY: touch.clientY,
      });
      canvas.dispatchEvent(mouseEvent);
    });

    canvas.addEventListener("touchmove", (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent("mousemove", {
        clientX: touch.clientX,
        clientY: touch.clientY,
      });
      canvas.dispatchEvent(mouseEvent);
    });

    canvas.addEventListener("touchend", (e) => {
      e.preventDefault();
      const mouseEvent = new MouseEvent("mouseup", {});
      canvas.dispatchEvent(mouseEvent);
    });
  }

  /**
   * パラメータウォッチャーをセットアップ (リアルタイム機能付き)
   */
  setupParameterWatchers() {
    const parameterElements = [
      "source-distance",
      "incident-angle-x",
      "incident-angle-y",
      "wavelength",
      "wavelength-min",
      "wavelength-max",
      "wavelength-samples",
      "screen-distance",
      "aperture-size",
      "screen-size",
      "zero-padding",
    ];

    parameterElements.forEach((id) => {
      const element = this.elements[id];
      if (element) {
        // スライダー値変更時の表示更新とリアルタイム計算
        element.addEventListener("input", () => {
          this.updateSliderDisplay(id);
          this.updateEngineParameters();
          // 光源距離またはスクリーン距離が変更された場合は位置関係図も更新
          if (id === "source-distance" || id === "screen-distance") {
            this.updateGeometryDiagram();
          }
          this.scheduleRealtimeCalculation();
        });
      }
    });

    // 光源タイプと波長モード変更時もリアルタイム計算
    this.elements["light-source-type"].addEventListener("change", () => {
      this.scheduleRealtimeCalculation();
    });

    this.elements["wavelength-mode"].addEventListener("change", () => {
      this.scheduleRealtimeCalculation();
    });
  }

  /**
   * スライダーの表示値を更新
   */
  updateSliderDisplay(elementId) {
    const slider = this.elements[elementId];
    const valueElement = this.elements[elementId + "-value"];

    if (!slider || !valueElement) return;

    let value = parseFloat(slider.value);
    let displayValue;

    // 単位変換処理
    const unit = slider.dataset.unit;

    switch (elementId) {
      case "incident-angle-x":
      case "incident-angle-y":
        displayValue = value.toFixed(2);
        break;
      case "wavelength":
      case "wavelength-min":
      case "wavelength-max":
        displayValue = Math.round(value).toString();
        break;
      case "aperture-size":
      case "screen-size":
        if (unit === "mm") {
          displayValue = value.toFixed(1);
        } else {
          displayValue = value.toFixed(3);
        }
        break;
      default:
        displayValue = value.toFixed(1);
    }

    valueElement.textContent = displayValue;
  }

  /**
   * 光学系の位置関係図を更新
   */
  updateGeometryDiagram() {
    const sourceDistance = parseFloat(this.elements["source-distance"].value);
    const screenDistance = parseFloat(this.elements["screen-distance"].value);
    const totalDistance = sourceDistance + screenDistance;

    // 数直線要素の実際の幅を取得
    const numberLineElement = document.querySelector('.number-line');
    if (!numberLineElement) return;
    
    const numberLineWidth = numberLineElement.clientWidth;
    const paddingTotal = 40; // 左右20pxずつのpadding
    const actualLineWidth = numberLineWidth - paddingTotal;

    // 数直線を総距離として扱い、開口を光源距離の位置に配置
    // 光源: 左端（0px）
    // 開口: 光源距離の比率位置  
    // スクリーン: 右端（actualLineWidth）
    
    const sourcePosition = 0; // 左端
    const aperturePosition = (sourceDistance / totalDistance) * actualLineWidth; // 比率位置
    const screenPosition = actualLineWidth; // 右端

    // マーカーの位置を更新（padding分のオフセット20pxを加算）
    this.elements["source-marker"].style.left = `${20 + sourcePosition}px`;
    this.elements["aperture-marker"].style.left = `${20 + aperturePosition}px`;
    this.elements["screen-marker"].style.left = `${20 + screenPosition}px`;

    // 距離ラベルを更新
    this.elements["source-distance-label"].textContent = `${sourceDistance.toFixed(1)}m`;
    this.elements["screen-distance-label"].textContent = `${screenDistance.toFixed(1)}m`;
    this.elements["total-distance-label"].textContent = `${totalDistance.toFixed(1)}m`;
  }

  /**
   * リアルタイム計算をスケジュール (throttling付き)
   */
  scheduleRealtimeCalculation() {
    if (!this.realtimeEnabled || this.calculating) {
      return;
    }

    // エンジンが初期化されていない場合は早期リターン
    if (!this.engine || !this.engine.initialized) {
      return;
    }

    // 前回のthrottleをクリア
    if (this.calculationThrottle) {
      clearTimeout(this.calculationThrottle);
    }

    // ステータス表示を更新
    this.updateRealtimeStatus("calculating");

    // throttled実行
    this.calculationThrottle = setTimeout(() => {
      this.runRealtimeCalculation();
    }, this.throttleDelay);
  }

  /**
   * リアルタイム計算を実行
   */
  async runRealtimeCalculation() {
    if (this.calculating) return;

    // エンジンが初期化されていない場合は早期リターン
    if (!this.engine || !this.engine.initialized) {
      return;
    }

    const now = performance.now();

    // 最小間隔制限
    if (now - this.lastCalculationTime < 50) {
      return;
    }

    this.lastCalculationTime = now;

    try {
      this.updateRealtimeStatus("calculating");
      await this.runCalculation();
      this.updateRealtimeStatus("active");
    } catch (error) {
      console.error("Realtime calculation error:", error);
      this.updateRealtimeStatus("error");

      // エラー状態を3秒後にリセット
      setTimeout(() => {
        if (this.realtimeEnabled) {
          this.updateRealtimeStatus("active");
        }
      }, 3000);
    }
  }

  /**
   * リアルタイムステータスを更新
   */
  updateRealtimeStatus(status) {
    const indicator = this.elements["realtime-indicator"];
    if (!indicator) return;

    // 既存のクラスを削除
    indicator.classList.remove("active", "calculating", "error");

    // 新しいクラスを追加
    if (status) {
      indicator.classList.add(status);
    }
  }

  /**
   * 光源パラメータ表示を切り替え
   */
  toggleLightSourceParams(sourceType) {
    const pointParams = this.elements["point-source-params"];
    const planeParams = this.elements["plane-source-params"];

    if (sourceType === "point") {
      pointParams.style.display = "block";
      planeParams.style.display = "none";
    } else {
      pointParams.style.display = "none";
      planeParams.style.display = "block";
    }
  }

  /**
   * 波長パラメータ表示を切り替え
   */
  toggleWavelengthParams(wavelengthMode) {
    const singleParams = this.elements["single-wavelength-params"];
    const multiParams = this.elements["multi-wavelength-params"];

    if (wavelengthMode === "single") {
      singleParams.style.display = "block";
      multiParams.style.display = "none";
    } else {
      singleParams.style.display = "none";
      multiParams.style.display = "block";
    }
  }

  /**
   * 描画開始
   */
  startDrawing(e) {
    this.isDrawing = true;
    this.isErasing = e.button === 2; // 右クリック
    this.draw(e);
  }

  /**
   * 描画実行
   */
  draw(e) {
    if (!this.isDrawing) return;

    const rect = this.apertureCanvas.getBoundingClientRect();
    
    // マウス座標を取得（スクロール位置も考慮）
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    
    // CSS表示サイズから内部座標への変換
    const canvas = this.apertureCanvas;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    // 内部座標に変換
    const x = clientX * scaleX;
    const y = clientY * scaleY;
    
    // ブラシサイズも同様にスケール
    const scaledBrushSize = this.brushSize * Math.min(scaleX, scaleY);

    const ctx = this.apertureCtx;
    ctx.globalCompositeOperation = this.isErasing
      ? "destination-out"
      : "source-over";

    if (this.isErasing) {
      ctx.globalAlpha = 1.0;
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.brushOpacity})`;
      ctx.globalAlpha = this.brushOpacity;
    }

    ctx.beginPath();
    ctx.arc(x, y, scaledBrushSize, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1.0;
  }

  /**
   * 描画停止
   */
  stopDrawing() {
    if (this.isDrawing) {
      this.isDrawing = false;
      // 描画終了時にリアルタイム計算をスケジュール
      this.scheduleRealtimeCalculation();
    }
  }

  /**
   * アパーチャをクリア
   */
  clearAperture() {
    const ctx = this.apertureCtx;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, this.apertureCanvas.width, this.apertureCanvas.height);

    // クリア後にリアルタイム計算をスケジュール
    this.scheduleRealtimeCalculation();
  }

  /**
   * プリセットをセットアップ
   */
  setupPresets() {
    this.presets.set("single-slit", () => {
      this.clearAperture();
      const ctx = this.apertureCtx;
      const width = this.apertureCanvas.width;
      const height = this.apertureCanvas.height;

      // 垂直な一重スリット
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(width * 0.48, 0, width * 0.04, height);
    });

    this.presets.set("double-slit", () => {
      this.clearAperture();
      const ctx = this.apertureCtx;
      const width = this.apertureCanvas.width;
      const height = this.apertureCanvas.height;

      // 二重スリット
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(width * 0.42, 0, width * 0.04, height); // 左スリット
      ctx.fillRect(width * 0.54, 0, width * 0.04, height); // 右スリット
    });

    this.presets.set("circular", () => {
      this.clearAperture();
      const ctx = this.apertureCtx;
      const width = this.apertureCanvas.width;
      const height = this.apertureCanvas.height;

      // 円形開口
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, width * 0.15, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /**
   * プリセットを適用
   */
  applyPreset(presetName) {
    const preset = this.presets.get(presetName);
    if (preset) {
      preset();
      // プリセット適用後にリアルタイム計算をスケジュール
      this.scheduleRealtimeCalculation();
    }
  }

  /**
   * デフォルトパラメータを読み込み
   */
  loadDefaultParameters() {
    // IMPL.md仕様に基づく物理的に妥当なデフォルト値
    const defaults = {
      "light-source-type": "point",
      "source-distance": 1.0, // 1.0m (点光源距離)
      "incident-angle-x": 0,
      "incident-angle-y": 0,
      "wavelength-mode": "single",
      wavelength: 550, // 550nm (緑、人間の視感度最大)
      "wavelength-min": 450, // 450nm (青)
      "wavelength-max": 650, // 650nm (赤)
      "wavelength-samples": 7, // 奇数サンプルで中心波長を含む
      "screen-distance": 2.0, // 2.0m (観察距離)
      "aperture-size": 10.0, // 10.0mm (スライダー表示値)
      "screen-size": 50, // 50mm (スライダー表示値)
      "zero-padding": 2, // 2倍ゼロパディング
      "brush-size": 8,
      "brush-opacity": 100,
    };

    for (const [id, value] of Object.entries(defaults)) {
      const element = this.elements[id];
      if (element) {
        element.value = value;
        if (id === "brush-size") {
          this.brushSize = value;
          this.elements["brush-size-value"].textContent = value;
        } else if (id === "brush-opacity") {
          this.brushOpacity = value / 100;
          this.elements["brush-opacity-value"].textContent = value;
        }
      }
    }

    // 初期スライダー表示値を更新
    this.initializeSliderDisplays();

    // 初期パラメータ表示を更新
    this.toggleLightSourceParams("point");
    this.toggleWavelengthParams("single");
    this.updateEngineParameters();

    // 初期位置関係図を更新
    this.updateGeometryDiagram();

    // リアルタイム状態を初期化
    this.updateRealtimeStatus("active");
  }

  /**
   * 全スライダーの表示値を初期化
   */
  initializeSliderDisplays() {
    const sliderIds = [
      "source-distance",
      "incident-angle-x",
      "incident-angle-y",
      "wavelength",
      "wavelength-min",
      "wavelength-max",
      "wavelength-samples",
      "screen-distance",
      "aperture-size",
      "screen-size",
    ];

    sliderIds.forEach((id) => {
      this.updateSliderDisplay(id);
    });
  }

  /**
   * エンジンパラメータを更新
   */
  updateEngineParameters() {
    // 単位変換処理
    const apertureSize = this.convertSliderValue("aperture-size");
    const screenSize = this.convertSliderValue("screen-size");

    const params = {
      resolution: 512, // 固定で512x512
      aperture_size: apertureSize,
      screen_distance: parseFloat(this.elements["screen-distance"].value),
      source_distance: parseFloat(this.elements["source-distance"].value),
      wavelength: parseFloat(this.elements["wavelength"].value) * 1e-9, // nm → m
      light_source: this.elements["light-source-type"].value,
      incident_angle: [
        parseFloat(this.elements["incident-angle-x"].value),
        parseFloat(this.elements["incident-angle-y"].value),
      ],
      calculation_method: "angular-spectrum", // 固定
      zero_padding: parseInt(this.elements["zero-padding"].value),
      screen_size: screenSize,
    };

    this.engine.updateParameters(params);
  }

  /**
   * スライダー値を適切な単位に変換
   */
  convertSliderValue(elementId) {
    const slider = this.elements[elementId];
    if (!slider) return 0;

    const value = parseFloat(slider.value);
    const factor = parseFloat(slider.dataset.factor) || 1.0;

    return value * factor;
  }

  /**
   * 計算を実行
   */
  async runCalculation() {
    if (this.calculating) return;

    try {
      this.calculating = true;
      this.updateCalculationStatus("計算実行中...");
      document.body.classList.add("calculating");

      const startTime = performance.now();

      // アパーチャテクスチャを作成
      const apertureTexture = this.createApertureTexture();

      // 波長設定を取得
      const wavelengths = this.getWavelengthsForCalculation();

      // 計算実行
      const resultTexture = await this.engine.calculate(
        apertureTexture,
        wavelengths
      );

      // デバッグログ: 最終テクスチャの確認
      console.log("Final result texture:", resultTexture);

      // 結果をスクリーンキャンバスに描画
      await this.displayResult(resultTexture);

      const endTime = performance.now();
      const calculationTime = endTime - startTime;

      // 統計情報を更新
      this.updateCalculationStats(calculationTime);

      this.updateCalculationStatus("計算完了");
      this.showMessage("計算が正常に完了しました", "success");

      // 計算履歴に追加
      this.addToHistory(calculationTime);
    } catch (error) {
      console.error("Calculation error:", error);
      this.updateCalculationStatus("計算エラー");
      this.showMessage(`計算エラー: ${error.message}`, "error");
    } finally {
      this.calculating = false;
      document.body.classList.remove("calculating");
    }
  }

  /**
   * アパーチャテクスチャを作成
   */
  createApertureTexture() {
    const canvas = this.apertureCanvas;
    const gl = this.engine.gl;

    // キャンバスからImageDataを取得
    const imageData = this.apertureCtx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    // 上下反転 (WebGLとCanvas 2Dの座標系の違いを修正)
    const flippedData = new Uint8ClampedArray(imageData.data.length);
    const width = canvas.width;
    const height = canvas.height;

    for (let y = 0; y < height; y++) {
      const srcRow = (height - 1 - y) * width * 4;
      const dstRow = y * width * 4;
      for (let x = 0; x < width * 4; x++) {
        flippedData[dstRow + x] = imageData.data[srcRow + x];
      }
    }

    // WebGLテクスチャを作成
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      width,
      height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      flippedData
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return texture;
  }

  /**
   * 計算用の波長配列を取得
   */
  getWavelengthsForCalculation() {
    const mode = this.elements["wavelength-mode"].value;

    if (mode === "single") {
      return [parseFloat(this.elements["wavelength"].value) * 1e-9];
    } else {
      const minWavelength =
        parseFloat(this.elements["wavelength-min"].value) * 1e-9;
      const maxWavelength =
        parseFloat(this.elements["wavelength-max"].value) * 1e-9;
      let samples = parseInt(this.elements["wavelength-samples"].value);

      // WebGLサンプラー制限により最大15波長
      samples = Math.min(samples, 15);

      const wavelengths = [];
      for (let i = 0; i < samples; i++) {
        const lambda =
          minWavelength + ((maxWavelength - minWavelength) * i) / (samples - 1);
        wavelengths.push(lambda);
      }
      return wavelengths;
    }
  }

  /**
   * 計算結果を表示
   */
  async displayResult(resultTexture) {
    const gl = this.engine.gl;
    const canvas = this.screenCanvas;

    console.log(
      "Displaying result texture to canvas:",
      canvas.width,
      "x",
      canvas.height
    );

    // WebGLで直接結果テクスチャを表示
    let displayProgram = this.engine.webglUtils.programs.get("display");
    if (!displayProgram) {
      displayProgram = this.createDisplayProgram();
    }

    const quad = this.engine.webglUtils.createFullscreenQuad();

    // メインフレームバッファ (スクリーン) に描画
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.useProgram(displayProgram);

    // 結果テクスチャをバインド
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, resultTexture);
    gl.uniform1i(gl.getUniformLocation(displayProgram, "u_texture"), 0);

    // 表示パラメータを設定
    gl.uniform1f(gl.getUniformLocation(displayProgram, "u_brightness"), 1.0);
    gl.uniform1f(gl.getUniformLocation(displayProgram, "u_contrast"), 1.0);

    // 頂点配列をセットアップ
    this.engine.webglUtils.setupVertexArray(quad, displayProgram);

    // 描画実行
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.flush();

    console.log("Display rendering completed");
  }

  /**
   * 表示用シェーダープログラムを作成
   */
  createDisplayProgram() {
    const displayFragmentShader = `#version 300 es
            precision highp float;
            
            in vec2 v_texCoord;
            uniform sampler2D u_texture;
            out vec4 fragColor;
            
            void main() {
                vec4 color = texture(u_texture, v_texCoord);
                fragColor = vec4(color.rgb, 1.0);
            }
        `;

    const program = this.engine.webglUtils.createProgram(
      CommonShaders.vertexShader,
      displayFragmentShader,
      "display"
    );

    return program;
  }

  /**
   * 計算統計を更新
   */
  updateCalculationStats(calculationTime) {
    const stats = this.engine.getCalculationStats();

    this.elements["calculation-time"].textContent = `${calculationTime.toFixed(
      2
    )}ms`;
    this.elements["fresnel-number"].textContent =
      stats.fresnel_number.toFixed(3);
    this.elements["diffraction-limit"].textContent = `${(
      stats.diffraction_limit * 1e6
    ).toFixed(2)}µm`;
    this.elements["memory-usage"].textContent = stats.memory_usage;
  }

  /**
   * 計算状態を更新
   */
  updateCalculationStatus(status) {
    this.elements["calculation-status"].textContent = status;
  }

  /**
   * パラメータをリセット
   */
  resetParameters() {
    this.loadDefaultParameters();
    this.clearAperture();
    this.showMessage("パラメータをリセットしました", "success");
  }

  /**
   * キャンバスサイズを調整
   */
  resizeCanvases() {
    // レスポンシブ対応
    const container = this.apertureCanvas.parentElement;
    const maxSize = Math.min(container.clientWidth, 512);

    // CSS表示サイズを設定
    this.apertureCanvas.style.width = `${maxSize}px`;
    this.apertureCanvas.style.height = `${maxSize}px`;
    this.screenCanvas.style.width = `${maxSize}px`;
    this.screenCanvas.style.height = `${maxSize}px`;
    
    // 内部解像度は固定（512x512）を維持
    // これによりWebGL計算との一貫性を保つ
    
    console.log(`Canvas resized - Display: ${maxSize}x${maxSize}, Internal: 512x512, Scale: ${512/maxSize}`);
  }

  /**
   * メッセージを表示
   */
  showMessage(message, type = "info") {
    // 簡易メッセージシステム
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;

    document.body.appendChild(messageDiv);

    setTimeout(() => {
      messageDiv.remove();
    }, 3000);
  }

  /**
   * 計算履歴に追加
   */
  addToHistory(calculationTime) {
    const historyEntry = {
      timestamp: new Date(),
      parameters: { ...this.engine.params },
      calculationTime: calculationTime,
    };

    this.calculationHistory.unshift(historyEntry);

    // 履歴は最大50件
    if (this.calculationHistory.length > 50) {
      this.calculationHistory.pop();
    }
  }
}

// アプリケーション起動
document.addEventListener("DOMContentLoaded", async () => {
  const app = new WaveOpticsApp();

  try {
    await app.initialize();
    console.log("Wave Optics Simulator ready!");
  } catch (error) {
    console.error("Failed to initialize application:", error);
    alert(`アプリケーションの初期化に失敗しました: ${error.message}`);
  }

  // グローバルからアクセス可能にする (デバッグ用)
  window.waveOpticsApp = app;
});
