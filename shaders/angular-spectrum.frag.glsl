#version 300 es

in vec2 v_texCoord;
uniform sampler2D u_spectrumReal;
uniform sampler2D u_spectrumImag;
uniform float u_wavelength;
uniform float u_screenDistance;
uniform float u_apertureSize;
uniform int u_resolution;
out vec4 fragColor;


void main() {
  float spectrum_real = texture(u_spectrumReal, v_texCoord).r;
  float spectrum_imag = texture(u_spectrumImag, v_texCoord).r;
  vec2 spectrum = vec2(spectrum_real, spectrum_imag);
  
  // 波数k = 2π/λ
  float k = TWO_PI / u_wavelength;
  
  // 正規化された周波数座標を物理単位に変換
  vec2 freq_coord = v_texCoord - 0.5; // [-0.5, 0.5]
  
  // IMPL.md仕様: 空間周波数の正確な計算
  // サンプリング間隔 Δx = apertureSize / resolution  
  // 最大空間周波数 f_max = 1/(2*Δx) = resolution/(2*apertureSize)
  float dx = u_apertureSize / float(u_resolution);
  float fx_max = 1.0 / (2.0 * dx); // Nyquist周波数
  
  // 空間周波数 [cycle/m]
  float fx = freq_coord.x * 2.0 * fx_max;  
  float fy = freq_coord.y * 2.0 * fx_max;
  
  // 横方向波数成分
  float kx = TWO_PI * fx;
  float ky = TWO_PI * fy;
  float k_perp_squared = kx * kx + ky * ky;
  
  vec2 propagated_spectrum;
  
  // サンプリング定理制限: |k_perp| < k かつ Nyquist制限内
  if (k_perp_squared < k * k) {
    // 伝搬波成分: H(fx,fy) = exp(i*kz*z)
    float kz = sqrt(k * k - k_perp_squared);
    float phase = kz * u_screenDistance;
    
    // 数値安定性のための位相ラッピング
    phase = mod(phase + PI, TWO_PI) - PI; // [-π, π]
    
    vec2 kernel = cpolar(1.0, phase);
    propagated_spectrum = cmul(spectrum, kernel);
  } else {
    // エバネッセント波 (指数減衰)
    float gamma = sqrt(k_perp_squared - k * k);
    float amplitude = exp(-gamma * u_screenDistance);
    
    // 数値精度のための最小値制限
    amplitude = max(amplitude, 1e-10);
    propagated_spectrum = spectrum * amplitude;
  }
  
  fragColor = vec4(propagated_spectrum.x, propagated_spectrum.y, 0.0, 1.0);
}
