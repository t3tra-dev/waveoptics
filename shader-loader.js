/**
 * シェーダーローダーシステム
 * 外部GLSLファイルを動的に読み込み、WebGLプログラムを作成
 */

class ShaderLoader {
  constructor() {
    this.shaderCache = new Map();
    this.commonShaderCode = "";
    this.initialized = false;
  }

  /**
   * 初期化 (共通シェーダーコードを読み込み)
   */
  async initialize() {
    try {
      this.commonShaderCode = await this.fetchShader("shaders/common.glsl");
      this.initialized = true;
      console.log("Shader loader initialized");
    } catch (error) {
      console.error("Failed to initialize shader loader:", error);
      throw error;
    }
  }

  /**
   * シェーダーファイルを取得
   * @param {string} path
   * @returns {Promise<string>}
   */
  async fetchShader(path) {
    if (this.shaderCache.has(path)) {
      return this.shaderCache.get(path);
    }

    try {
      const response = await fetch(path);
      if (!response.ok) {
        throw new Error(`Failed to fetch shader: ${path} (${response.status})`);
      }

      const shaderCode = await response.text();
      this.shaderCache.set(path, shaderCode);
      return shaderCode;
    } catch (error) {
      console.error(`Error loading shader from ${path}:`, error);
      throw error;
    }
  }

  /**
   * シェーダーコードを共通コードとマージ
   * @param {string} shaderCode
   * @returns {string}
   */
  mergeWithCommon(shaderCode) {
    // #version行を抽出
    const versionMatch = shaderCode.match(/#version\s+.*?\n/);
    const version = versionMatch ? versionMatch[0] : "#version 300 es\n";

    // #version以降のコードを取得
    let codeWithoutVersion = shaderCode.replace(/#version\s+.*?\n/, "");

    // 既存のprecision指定を除去 (common.glslに含まれているため)
    codeWithoutVersion = codeWithoutVersion.replace(
      /precision\s+\w+\s+float\s*;\s*\n?/g,
      ""
    );

    // 共通コードと結合
    return version + this.commonShaderCode + "\n" + codeWithoutVersion;
  }

  /**
   * シェーダープログラムを作成
   * @param {WebGL2RenderingContext} gl
   * @param {string} vertexShaderPath
   * @param {string} fragmentShaderPath
   * @param {Object} defines マクロ定義
   * @returns {Promise<WebGLProgram>}
   */
  async createProgram(gl, vertexShaderPath, fragmentShaderPath, defines = {}) {
    if (!this.initialized) {
      throw new Error("Shader loader not initialized");
    }

    try {
      // シェーダーコードを読み込み
      let vertexCode = await this.fetchShader(vertexShaderPath);
      let fragmentCode = await this.fetchShader(fragmentShaderPath);

      // 両方のシェーダーに共通コードを追加
      vertexCode = this.mergeWithCommon(vertexCode);
      fragmentCode = this.mergeWithCommon(fragmentCode);

      // マクロ定義を処理
      let processedVertexCode = this.processDefines(vertexCode, defines);
      let processedFragmentCode = this.processDefines(fragmentCode, defines);

      // WebGLシェーダーを作成
      const vertexShader = this.compileShader(
        gl,
        processedVertexCode,
        gl.VERTEX_SHADER
      );
      const fragmentShader = this.compileShader(
        gl,
        processedFragmentCode,
        gl.FRAGMENT_SHADER
      );

      // プログラムをリンク
      const program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const error = gl.getProgramInfoLog(program);
        console.error("Program link error:", error);
        console.error("Vertex shader:", vertexShaderPath);
        console.error("Fragment shader:", fragmentShaderPath);
        gl.deleteProgram(program);
        throw new Error(`Program link failed: ${error}`);
      }

      // シェーダーを削除 (プログラムにリンク済み)
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);

      return program;
    } catch (error) {
      console.error("Failed to create shader program:", error);
      throw error;
    }
  }

  /**
   * マクロ定義を処理
   * @param {string} shaderCode
   * @param {Object} defines
   * @returns {string}
   */
  processDefines(shaderCode, defines) {
    let processedCode = shaderCode;

    // #define文を先頭に追加
    const defineStatements = Object.entries(defines)
      .map(([key, value]) => `#define ${key} ${value}`)
      .join("\n");

    if (defineStatements) {
      // #version行の後に#defineを挿入
      processedCode = processedCode.replace(
        /(#version\s+.*?\n)/,
        `$1${defineStatements}\n`
      );
    }

    return processedCode;
  }

  /**
   * シェーダーをコンパイル
   * @param {WebGL2RenderingContext} gl
   * @param {string} source
   * @param {number} type
   * @returns {WebGLShader}
   */
  compileShader(gl, source, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      console.error("Shader compile error:", error);
      console.error("Shader source:", source);
      gl.deleteShader(shader);
      throw new Error(`Shader compilation failed: ${error}`);
    }

    return shader;
  }

  /**
   * プリセットプログラムを作成
   * @param {WebGL2RenderingContext} gl
   * @param {WebGLUtils} webglUtils
   * @returns {Promise<Object>}
   */
  async createAllPrograms(gl, webglUtils) {
    const programs = {};

    try {
      // 表示用プログラム
      programs.display = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/display.frag.glsl"
      );

      // 点光源プログラム
      programs.pointSource = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/point-source.frag.glsl"
      );

      // 平面波プログラム
      programs.planeWave = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/plane-wave.frag.glsl"
      );

      // アパーチャ透過プログラム
      programs.apertureTransmission = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/aperture-transmission.frag.glsl"
      );

      // 角スペクトル法プログラム
      programs.angularSpectrum = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/angular-spectrum.frag.glsl"
      );

      // 強度計算プログラム
      programs.intensity = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/intensity.frag.glsl"
      );

      // 色変換プログラム
      programs.spectrumToXYZ = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/spectrum-to-xyz.frag.glsl"
      );

      programs.XYZToSRGB = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/xyz-to-srgb.frag.glsl"
      );

      programs.monochromaticColor = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/monochromatic-color.frag.glsl"
      );

      programs.phaseColor = await this.createProgram(
        gl,
        "shaders/vertex.glsl",
        "shaders/phase-color.frag.glsl"
      );

      console.log("All shader programs created successfully");
      return programs;
    } catch (error) {
      console.error("Failed to create shader programs:", error);
      throw error;
    }
  }

  /**
   * キャッシュをクリア
   */
  clearCache() {
    this.shaderCache.clear();
  }
}
