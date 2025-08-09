/**
 * WebGL ユーティリティ関数
 * 波動光学計算用のWebGL基盤機能
 */

class WebGLUtils {
  constructor() {
    this.gl = null;
    this.programs = new Map();
    this.textures = new Map();
    this.framebuffers = new Map();
  }

  /**
   * WebGLコンテキストを初期化
   * @param {HTMLCanvasElement} canvas
   * @returns {WebGL2RenderingContext|null}
   */
  initializeWebGL(canvas) {
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });

    if (!gl) {
      console.error("WebGL2がサポートされていません");
      return null;
    }

    // 必要な拡張機能をチェック
    const requiredExtensions = [
      "EXT_color_buffer_float",
      "OES_texture_float_linear",
    ];

    for (const ext of requiredExtensions) {
      if (!gl.getExtension(ext)) {
        console.warn(`WebGL拡張機能 ${ext} が利用できません`);
      }
    }

    this.gl = gl;
    return gl;
  }

  /**
   * シェーダーをコンパイル
   * @param {string} source シェーダーソースコード
   * @param {number} type シェーダータイプ (gl.VERTEX_SHADER | gl.FRAGMENT_SHADER)
   * @returns {WebGLShader|null}
   */
  compileShader(source, type) {
    const gl = this.gl;
    const shader = gl.createShader(type);

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("シェーダーコンパイルエラー:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  /**
   * シェーダープログラムを作成
   * @param {string} vertexSource 頂点シェーダーソース
   * @param {string} fragmentSource フラグメントシェーダーソース
   * @param {string} name プログラム名
   * @returns {WebGLProgram|null}
   */
  createProgram(vertexSource, fragmentSource, name = "") {
    const gl = this.gl;

    const vertexShader = this.compileShader(vertexSource, gl.VERTEX_SHADER);
    const fragmentShader = this.compileShader(
      fragmentSource,
      gl.FRAGMENT_SHADER
    );

    if (!vertexShader || !fragmentShader) {
      return null;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("プログラムリンクエラー:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }

    // シェーダーは削除可能
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (name) {
      this.programs.set(name, program);
    }

    return program;
  }

  /**
   * テクスチャを作成
   * @param {number} width 幅
   * @param {number} height 高さ
   * @param {number} internalFormat 内部フォーマット
   * @param {number} format フォーマット
   * @param {number} type データタイプ
   * @param {ArrayBufferView|null} data データ
   * @param {string} name テクスチャ名
   * @returns {WebGLTexture}
   */
  createTexture(
    width,
    height,
    internalFormat,
    format,
    type,
    data = null,
    name = ""
  ) {
    const gl = this.gl;
    const texture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      internalFormat,
      width,
      height,
      0,
      format,
      type,
      data
    );

    // フィルタリング設定 (FFTには重要)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    if (name) {
      this.textures.set(name, texture);
    }

    return texture;
  }

  /**
   * 複素数用テクスチャペアを作成
   * @param {number} width
   * @param {number} height
   * @param {string} baseName
   * @returns {{real: WebGLTexture, imag: WebGLTexture}}
   */
  createComplexTexturePair(width, height, baseName = "") {
    const gl = this.gl;

    const real = this.createTexture(
      width,
      height,
      gl.R32F,
      gl.RED,
      gl.FLOAT,
      null,
      baseName ? `${baseName}_real` : ""
    );

    const imag = this.createTexture(
      width,
      height,
      gl.R32F,
      gl.RED,
      gl.FLOAT,
      null,
      baseName ? `${baseName}_imag` : ""
    );

    return { real, imag };
  }

  /**
   * フレームバッファを作成
   * @param {WebGLTexture} texture
   * @param {string} name
   * @returns {WebGLFramebuffer}
   */
  createFramebuffer(texture, name = "") {
    const gl = this.gl;
    const framebuffer = gl.createFramebuffer();

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    );

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      console.error("フレームバッファが完全ではありません");
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    if (name) {
      this.framebuffers.set(name, framebuffer);
    }

    return framebuffer;
  }

  /**
   * 全画面クアッドのバッファを作成
   * @returns {WebGLBuffer}
   */
  createFullscreenQuad() {
    const gl = this.gl;
    const vertices = new Float32Array([
      -1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1,
    ]);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    return buffer;
  }

  /**
   * 頂点配列オブジェクトをセットアップ
   * @param {WebGLBuffer} vertexBuffer
   * @param {WebGLProgram} program
   */
  setupVertexArray(vertexBuffer, program) {
    const gl = this.gl;

    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);

    const positionLocation = gl.getAttribLocation(program, "a_position");
    const texCoordLocation = gl.getAttribLocation(program, "a_texCoord");

    if (positionLocation >= 0) {
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 16, 0);
    }

    if (texCoordLocation >= 0) {
      gl.enableVertexAttribArray(texCoordLocation);
      gl.vertexAttribPointer(texCoordLocation, 2, gl.FLOAT, false, 16, 8);
    }
  }

  /**
   * レンダーパスを実行
   * @param {WebGLProgram} program
   * @param {WebGLFramebuffer|null} framebuffer
   * @param {Object} uniforms
   * @param {WebGLBuffer} vertexBuffer
   */
  renderPass(program, framebuffer, uniforms = {}, vertexBuffer) {
    const gl = this.gl;

    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);

    // ビューポート設定
    if (framebuffer) {
      // フレームバッファのサイズを取得 (簡単のため512x512と仮定)
      gl.viewport(0, 0, 512, 512);
    } else {
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    }

    // ユニフォーム設定
    let textureUnit = 0;
    for (const [name, value] of Object.entries(uniforms)) {
      const location = gl.getUniformLocation(program, name);
      if (location === null) continue;

      if (value instanceof WebGLTexture) {
        gl.activeTexture(gl.TEXTURE0 + textureUnit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(location, textureUnit);
        textureUnit++;
      } else if (typeof value === "number") {
        // シェーダーでintと宣言されているユニフォームかチェック
        if (
          name.includes("numWavelengths") ||
          name.includes("resolution") ||
          name.includes("size") ||
          name.includes("stage") ||
          name.includes("component") ||
          name.includes("u_inverse")
        ) {
          gl.uniform1i(location, Math.round(value));
        } else {
          gl.uniform1f(location, value);
        }
      } else if (typeof value === "boolean") {
        gl.uniform1i(location, value ? 1 : 0);
      } else if (Array.isArray(value) || value instanceof Float32Array) {
        if (value.length === 1) {
          gl.uniform1f(location, value[0]);
        } else if (value.length === 2) {
          gl.uniform2fv(location, value);
        } else if (value.length === 3) {
          gl.uniform3fv(location, value);
        } else if (value.length === 4) {
          gl.uniform4fv(location, value);
        } else {
          // 大きな配列の場合は1fv配列として設定
          gl.uniform1fv(location, value);
        }
      }
    }

    // 描画実行
    this.setupVertexArray(vertexBuffer, program);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * テクスチャからピクセルデータを読み取り
   * @param {WebGLTexture} texture
   * @param {number} width
   * @param {number} height
   * @param {number} format
   * @param {number} type
   * @returns {ArrayBufferView}
   */
  readPixels(texture, width, height, format = null, type = null) {
    const gl = this.gl;

    format = format || gl.RED;
    type = type || gl.FLOAT;

    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    );

    const pixels = new Float32Array(
      width * height * (format === gl.RGBA ? 4 : 1)
    );
    gl.readPixels(0, 0, width, height, format, type, pixels);

    gl.deleteFramebuffer(framebuffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return pixels;
  }

  /**
   * リソースをクリーンアップ
   */
  cleanup() {
    const gl = this.gl;

    // プログラムの削除
    for (const program of this.programs.values()) {
      gl.deleteProgram(program);
    }
    this.programs.clear();

    // テクスチャの削除
    for (const texture of this.textures.values()) {
      gl.deleteTexture(texture);
    }
    this.textures.clear();

    // フレームバッファの削除
    for (const framebuffer of this.framebuffers.values()) {
      gl.deleteFramebuffer(framebuffer);
    }
    this.framebuffers.clear();
  }

  /**
   * パフォーマンス統計を取得
   * @returns {Object}
   */
  getPerformanceStats() {
    const gl = this.gl;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");

    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "Unknown",
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : "Unknown",
      version: gl.getParameter(gl.VERSION),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxFragmentUniforms: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
      maxVertexUniforms: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),
    };
  }
}

/**
 * 共通のシェーダーコード
 */
const CommonShaders = {
  // 基本的な頂点シェーダー
  vertexShader: `#version 300 es
        
        in vec2 a_position;
        in vec2 a_texCoord;
        
        out vec2 v_texCoord;
        
        void main() {
            gl_Position = vec4(a_position, 0.0, 1.0);
            v_texCoord = a_texCoord;
        }
    `,

  // コピー用フラグメントシェーダー
  copyFragmentShader: `#version 300 es
        
        in vec2 v_texCoord;
        uniform sampler2D u_texture;
        out vec4 fragColor;
        
        void main() {
            fragColor = texture(u_texture, v_texCoord);
        }
    `,

  // 複素数演算用ユーティリティ関数
  complexUtils: `
        vec2 cmul(vec2 a, vec2 b) {
            return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
        }
        
        vec2 cdiv(vec2 a, vec2 b) {
            float denom = b.x * b.x + b.y * b.y;
            return vec2((a.x * b.x + a.y * b.y) / denom, (a.y * b.x - a.x * b.y) / denom);
        }
        
        float cabs(vec2 z) {
            return sqrt(z.x * z.x + z.y * z.y);
        }
        
        vec2 cexp(vec2 z) {
            float r = exp(z.x);
            return vec2(r * cos(z.y), r * sin(z.y));
        }
        
        vec2 cpolar(float r, float theta) {
            return vec2(r * cos(theta), r * sin(theta));
        }
    `,
};
