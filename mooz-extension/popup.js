document.querySelector('button').onclick = async () => {
  const status = document.querySelector('[role=status]');
  const box = document.querySelector('textarea');
  box.value = '';
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const [{result}] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:extractProduct});
    if (result.error) { status.textContent = result.error; return; }
    box.value = JSON.stringify(result,null,2);
    await navigator.clipboard.writeText(box.value);
    status.textContent = 'Đã sao chép. ' + (!result.price_cny || !result.title_cn ?
      'Cần nhập tay tên hoặc giá chưa xác định.' : result.images.length + ' ảnh · ' + result.skus.length + ' phân loại.');
  } catch {
    status.textContent = box.value ? 'Chọn và chép JSON bên dưới.' : 'Không đọc được trang. Mở lại trang sản phẩm rồi thử lại.';
  }
};
