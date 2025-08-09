#version 300 es

in vec2 v_texCoord;
uniform sampler2D u_texture;
uniform float u_brightness;
uniform float u_contrast;
out vec4 fragColor;

void main() {
  vec4 color = texture(u_texture, v_texCoord);
  
  // 輝度・コントラスト調整
  color.rgb = (color.rgb - 0.5) * u_contrast + 0.5;
  color.rgb *= u_brightness;
  color.rgb = clamp(color.rgb, 0.0, 1.0);
  
  fragColor = vec4(color.rgb, 1.0);
}
