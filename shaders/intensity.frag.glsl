#version 300 es

in vec2 v_texCoord;
uniform sampler2D u_real;
uniform sampler2D u_imag;
uniform float u_scale;
uniform bool u_logScale;
out vec4 fragColor;

void main() {
  float real = texture(u_real, v_texCoord).r;
  float imag = texture(u_imag, v_texCoord).r;
  
  float intensity = (real*real + imag*imag) * u_scale;
  
  if (u_logScale) {
    // 対数スケール表示 (ダイナミックレンジ拡張)
    intensity = log(1.0 + intensity * 1000.0) / log(1001.0);
  }
  
  fragColor = vec4(intensity, intensity, intensity, 1.0);
}
